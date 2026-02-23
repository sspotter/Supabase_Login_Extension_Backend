import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { corsJson, handleCorsPreFlight } from "@/lib/cors";
import { verifySessionToken } from "@/lib/jwt";

/**
 * GET /api/profile
 * 
 * Returns the authenticated user's full profile for dashboard display.
 * Securely validates session and device bind.
 * 
 * Headers required:
 *   Authorization: Bearer <jwt_access_token>
 * 
 * Response (200):
 *   {
 *     email, status, plan, created_at,
 *     limits: { devices: 1, maxDevices: 3 }
 *   }
 */

export async function OPTIONS() {
    return handleCorsPreFlight();
}

export async function GET(req: NextRequest) {
    try {
        const authHeader = req.headers.get("Authorization");
        const deviceId = req.headers.get("x-device-id");

        if (!authHeader?.startsWith("Bearer ")) {
            return corsJson({ error: "No token provided" }, 401);
        }

        if (!deviceId) {
            return corsJson({ error: "Missing device identifier" }, 400);
        }

        const token = authHeader.slice(7);

        // 1. Verify custom token
        const payload = await verifySessionToken(token);
        if (!payload) {
            return corsJson({ error: "Invalid or expired session token" }, 401);
        }

        const { userId, sessionId, tokenVersion } = payload;

        // 2. Fetch User and Session Status
        const { data: user, error: userError } = await supabaseAdmin
            .from("users")
            .select("*, sessions!inner(*)")
            .eq("id", userId)
            .eq("sessions.id", sessionId)
            .single();

        if (userError || !user) {
            return corsJson({ error: "Session invalidated" }, 403);
        }

        const session = (user as any).sessions[0];

        // 3. Security Checks
        if (!user.is_active) return corsJson({ error: "Account disabled" }, 403);
        if (user.token_version !== tokenVersion) return corsJson({ error: "Security alert: Token rotated" }, 403);
        if (!session.is_active) return corsJson({ error: "Session ended" }, 403);
        if (session.device_id !== deviceId) return corsJson({ error: "Device mismatch" }, 403);

        // 4. Update activity
        await supabaseAdmin.from("sessions").update({ last_seen: new Date().toISOString() }).eq("id", sessionId);

        // 5. Get active session count (for total devices display)
        const { count: sessionCount } = await supabaseAdmin
            .from("sessions")
            .select("*", { count: "exact", head: true })
            .eq("user_id", user.id)
            .eq("is_active", true);

        // 6. Return combined profile
        return corsJson({
            id: user.id,
            email: user.email,
            plan: user.plan,
            isPaid: user.is_paid,
            isActive: user.is_active,
            created_at: user.created_at,
            limits: {
                sessions: sessionCount || 0,
                maxDevices: user.max_devices || 1,
            },
        });
    } catch (error) {
        console.error("Profile fetch system error:", error);
        return corsJson({ error: "Internal server error" }, 500);
    }
}
