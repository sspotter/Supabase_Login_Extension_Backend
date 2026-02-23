import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { corsJson, handleCorsPreFlight } from "@/lib/cors";
import { verifySessionToken } from "@/lib/jwt";

/**
 * POST /api/verify
 * 
 * Secure stateful verification of user session and device.
 * Validates the custom session-bound JWT and checks the live database status.
 * 
 * Headers required:
 *   Authorization: Bearer <session_jwt_token>
 *   x-device-id: <unique_device_identifier>
 * 
 * Response (200):
 *   { access: true, user: { email: "...", isPaid: true, plan: "pro" } }
 * 
 * Response (401):
 *   { access: false, error: "Missing or invalid authorization header" | "Invalid or expired session token" }
 * 
 * Response (403):
 *   { access: false, error: "Session not found or invalidated" | "Account disabled" | "Security alert: Token rotated. Please login again." | "Session terminated. Please login again." | "Security alert: Device mismatch for this session" | "Subscription expired" }
 * 
 * Response (500):
 *   { access: false, error: "Internal server error" }
 */

export async function OPTIONS() {
    return handleCorsPreFlight();
}

export async function POST(req: NextRequest) {
    try {
        const authHeader = req.headers.get("Authorization");
        const deviceId = req.headers.get("x-device-id");

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return corsJson({ access: false, error: "Missing or invalid authorization header" }, 401);
        }

        if (!deviceId) {
            return corsJson({ access: false, error: "Missing device identifier (x-device-id)" }, 400);
        }

        const token = authHeader.split(" ")[1];
        console.log("[Verify] Token sample:", token.substring(0, 10), "DeviceId:", deviceId);

        // 1. Verify Custom Session Token
        const payload = await verifySessionToken(token);
        if (!payload) {
            console.error("[Verify] JWT Verification failed. The token is likely invalid or signed with a different key.");
            return corsJson({ access: false, error: "Invalid or expired session token" }, 401);
        }

        console.log("[Verify] Token verified. Payload:", JSON.stringify(payload));
        const { userId, sessionId, tokenVersion } = payload;

        // 2. Fetch User and Session Status (Single Query)
        console.log("[Verify] Querying DB - userId:", userId, "sessionId:", sessionId);
        const { data: user, error: userError } = await supabaseAdmin
            .from("users")
            .select("*, sessions!inner(*)")
            .eq("id", userId)
            .eq("sessions.id", sessionId)
            .single();

        if (userError || !user) {
            console.error("Verification failed (User/Session not found):", userError);
            return corsJson({ access: false, error: "Session not found or invalidated" }, 403);
        }

        const session = (user as any).sessions[0];

        // 3. Security Checks
        // Check User Status
        if (!user.is_active) {
            return corsJson({ access: false, error: "Account disabled" }, 403);
        }

        // Check Token Rotation
        if (user.token_version !== tokenVersion) {
            return corsJson({ access: false, error: "Security alert: Token rotated. Please login again." }, 403);
        }

        // Check Session Activity
        if (!session.is_active) {
            return corsJson({ access: false, error: "Session terminated. Please login again." }, 403);
        }

        // Check Device Binding
        if (session.device_id !== deviceId) {
            return corsJson({ access: false, error: "Security alert: Device mismatch for this session" }, 403);
        }

        // Check Subscription Expiration
        if (user.subscription_expires_at && new Date(user.subscription_expires_at) < new Date()) {
            // Downgrade or Warn
            if (user.is_paid) {
                await supabaseAdmin.from("users").update({ is_paid: false }).eq("id", user.id);
            }
            return corsJson({ access: false, error: "Subscription expired" }, 403);
        }

        // 4. Update Activity Tracking
        const ip = req.headers.get("x-forwarded-for") || "unknown";
        const ua = req.headers.get("user-agent") || "unknown";

        await supabaseAdmin
            .from("sessions")
            .update({
                last_seen: new Date().toISOString(),
                ip_address: ip,
                user_agent: ua
            })
            .eq("id", sessionId);

        // 5. Return success
        return corsJson({
            access: true,
            user: {
                email: user.email,
                isPaid: user.is_paid,
                plan: user.plan
            }
        });

    } catch (error) {
        return corsJson(
            {
                access: false,
                error: error instanceof Error ? error.message : "Internal server error",
            },
            500
        );
    }
}
