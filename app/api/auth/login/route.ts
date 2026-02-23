import { NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { corsJson, handleCorsPreFlight } from "@/lib/cors";
import { signSessionToken } from "@/lib/jwt";

/**
 * POST /api/auth/login
 * 
 * Authenticates user, creates a database session, and returns a custom-bound JWT.
 */

export async function OPTIONS() {
    return handleCorsPreFlight();
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { email, password, device_id } = body;

        console.log(`[Auth Login] Attempting login for: ${email}, device: ${device_id}`);

        if (!email || !password || !device_id) {
            return corsJson({ error: "Email, password, and device_id are required" }, 400);
        }

        // 1. Pre-Check User Profile (by Email)
        // We do this before auth to:
        // a) Return 403 immediately if disabled (skipping expensive/risky auth context switch)
        // b) Get user metadata early
        console.log(`[Auth Login] [1/5] Pre-checking profile for: ${email}`);
        const { data: profile, error: profileError } = await supabaseAdmin
            .from("users")
            .select("*")
            .eq("email", email)
            .maybeSingle();

        if (profileError) {
            console.error("[Auth Login] Error fetching profile during pre-check:", profileError);
            return corsJson({ error: "Authentication service unavailable" }, 500);
        }

        if (!profile) {
            // Optional: for security, you might want to return 401 here to not reveal user existence, 
            // but for this extension flow, 401 is usually fine if creds fail later anyway.
            console.warn(`[Auth Login] Profile not found for email: ${email}`);
            return corsJson({ error: "Invalid credentials" }, 401);
        }

        // 2. Immediate Status Guard
        if (!profile.is_active) {
            console.warn(`[Auth Login] REJECTED: User ${email} is inactive/disabled.`);
            return corsJson({ error: "Account disabled" }, 403);
        }

        // 3. Authenticate with Supabase
        // CRITICAL: We create a fresh client here. The singleton 'supabaseAdmin' has the 
        // service_role key. If we used it to 'signInWithPassword', it would switch the 
        // singleton's internal state to the authenticated user, causing subsequent 
        // service_role operations (like session upsert) to fail or hang due to RLS.
        console.log(`[Auth Login] [2/5] Verifying credentials for: ${email}`);
        const tempClient = createClient(
            process.env.SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, // Use anon key for password auth
            { auth: { persistSession: false } }
        );

        const { data: authData, error: authError } = await tempClient.auth.signInWithPassword({
            email,
            password
        });

        if (authError || !authData.user) {
            console.warn(`[Auth Login] Auth failed for ${email}:`, authError?.message);
            return corsJson({ error: "Invalid credentials" }, 401);
        }

        const user = authData.user;
        console.log(`[Auth Login] Auth successful. User ID: ${user.id}`);

        // 4. Subscription/Limit Logic (Continues with Service Role)
        console.log(`[Auth Login] [3/5] Checking limits for user ${user.id}`);

        // Subscription Expiration Check
        if (profile.subscription_expires_at) {
            const expiry = new Date(profile.subscription_expires_at);
            if (expiry < new Date()) {
                if (profile.is_paid) {
                    console.log(`[Auth Login] subscription expired for ${user.id}, downgrading...`);
                    await supabaseAdmin.from("users").update({ is_paid: false }).eq("id", user.id);
                    profile.is_paid = false;
                }
            }
        }

        // Device Limit Enforcement
        const { count: sessionCount } = await supabaseAdmin
            .from("sessions")
            .select("*", { count: "exact", head: true })
            .eq("user_id", user.id)
            .eq("is_active", true);

        const limit = profile.max_devices || 1;
        if (sessionCount !== null && sessionCount >= limit) {
            const { data: existingSession } = await supabaseAdmin
                .from("sessions")
                .select("id")
                .eq("user_id", user.id)
                .eq("device_id", device_id)
                .eq("is_active", true)
                .maybeSingle();

            if (!existingSession) {
                console.warn(`[Auth Login] Device limit reached for ${user.id}: ${sessionCount}/${limit}`);
                return corsJson({
                    error: "Device limit reached",
                    details: `Current active sessions: ${sessionCount}/${limit}. Logout other devices first.`
                }, 403);
            }
        }

        // 5. Create / Update Session Record (Using Admin Client)
        console.log(`[Auth Login] [4/5] Upserting session for user: ${user.id}`);
        const ip = req.headers.get("x-forwarded-for") || "unknown";
        const ua = req.headers.get("user-agent") || "unknown";

        const { data: sessionRecord, error: sessionError } = await supabaseAdmin
            .from("sessions")
            .upsert({
                user_id: user.id,
                device_id: device_id,
                ip_address: ip,
                user_agent: ua,
                is_active: true,
                last_seen: new Date().toISOString()
            }, { onConflict: 'user_id,device_id' })
            .select()
            .single();

        if (sessionError || !sessionRecord) {
            console.error("[Auth Login] Session creation failed:", sessionError);
            return corsJson({ error: "Could not create session", dbError: sessionError?.message }, 500);
        }

        // 6. Generate Custom JWT
        console.log(`[Auth Login] [5/5] Generating custom JWT for session: ${sessionRecord.id}`);
        const token = await signSessionToken({
            userId: user.id,
            sessionId: sessionRecord.id,
            tokenVersion: profile.token_version || 1,
            email: user.email!
        });

        // 7. Track usage (Background)
        supabaseAdmin.from("usage_logs").insert({
            user_id: user.id,
            action: "login",
            metadata: { device_id, session_id: sessionRecord.id }
        }).then(({ error }) => { if (error) console.warn("[Auth Login] usage_log error:", error); });

        console.log(`[Auth Login] Login complete for user ${user.id}`);
        return corsJson({
            token,
            sessionId: sessionRecord.id,
            user: {
                id: user.id,
                email: user.email,
                isPaid: profile.is_paid,
                plan: profile.plan,
                maxDevices: limit,
                expiresAt: profile.subscription_expires_at
            }
        });

    } catch (error) {
        console.error("[Auth Login] UNHANDLED CRASH:", error);
        return corsJson({ error: "Internal server error" }, 500);
    }
}
