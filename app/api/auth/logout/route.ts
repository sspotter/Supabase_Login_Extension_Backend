import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { corsJson, handleCorsPreFlight } from "@/lib/cors";
import { verifySessionToken } from "@/lib/jwt";

/**
 * POST /api/auth/logout
 * 
 * Invalidates a session in the database.
 */

export async function OPTIONS() {
    return handleCorsPreFlight();
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { sessionId, device_id } = body;

        // Note: For extra security, we could also verify the JWT here
        // but since the intention is to logout, marking the sessionId 
        // as inactive is the priority.

        const authHeader = req.headers.get("Authorization");
        const token = authHeader?.split(" ")[1];

        if (token) {
            const payload = await verifySessionToken(token);
            if (payload && payload.sessionId) {
                // Invalidate the session from token if sessionId not in body
                const idToInvalidate = sessionId || payload.sessionId;

                await supabaseAdmin
                    .from("sessions")
                    .update({ is_active: false })
                    .eq("id", idToInvalidate)
                    .eq("device_id", device_id);
            }
        } else if (sessionId && device_id) {
            // Fallback for session identifier
            await supabaseAdmin
                .from("sessions")
                .update({ is_active: false })
                .eq("id", sessionId)
                .eq("device_id", device_id);
        }

        return corsJson({ success: true, message: "Logged out successfully" });
    } catch (error) {
        console.error("Logout error:", error);
        return corsJson({ error: "Internal server error" }, 500);
    }
}
