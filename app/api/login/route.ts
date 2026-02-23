import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { corsJson, handleCorsPreFlight } from "@/lib/cors";

/**
 * POST /api/login
 * 
 * Authenticates a user with email + password via Supabase Auth.
 * Returns a JWT access token and user profile data.
 * 
 * Body:
 *   { "email": "user@example.com", "password": "secret" }
 * 
 * Response (200):
 *   { token, user: { email, isPaid, plan, status, subscriptionEnds } }
 * 
 * Response (400):
 *   { error: "Email and password are required" }
 * 
 * Response (401):
 *   { error: "Invalid email or password" }
 */

export async function OPTIONS() {
    return handleCorsPreFlight();
}

export async function POST(req: NextRequest) {
    try {
        // --- 1. Parse request body ---
        let body: { email?: string; password?: string };
        try {
            body = await req.json();
        } catch {
            return corsJson({ error: "Invalid request body" }, 400);
        }

        const { email, password } = body;

        if (!email || !password) {
            return corsJson({ error: "Email and password are required" }, 400);
        }

        // --- 2. Authenticate with Supabase Auth ---
        const { data: authData, error: authError } =
            await supabaseAdmin.auth.signInWithPassword({
                email,
                password,
            });

        if (authError || !authData.session) {
            console.error("Login failed for:", email, authError?.message);
            return corsJson(
                { error: authError?.message || "Invalid email or password" },
                401
            );
        }

        const { session, user } = authData;
        const token = session.access_token;

        // --- 3. Get user profile from `users` table ---
        let { data: profile, error: profileError } = await supabaseAdmin
            .from("users")
            .select("email, status, plan, is_paid, created_at, updated_at")
            .eq("id", user.id)
            .maybeSingle();

        // Fallback: create profile if it doesn't exist
        if (!profile && !profileError) {
            console.log(`Profile missing for user ${user.id}, creating fallback on login...`);
            const { data: newProfile, error: createError } = await supabaseAdmin
                .from("users")
                .insert({
                    id: user.id,
                    email: user.email!,
                    status: "active",
                    plan: "free",
                    is_paid: false,
                })
                .select()
                .single();

            if (!createError) {
                profile = newProfile;
            } else {
                console.error("Failed to create fallback profile:", createError);
            }
        }

        if (profileError || !profile) {
            return corsJson(
                { error: "User profile not found in database" },
                404
            );
        }

        // --- 4. Check account status ---
        if (profile.status !== "active") {
            return corsJson(
                {
                    error: `Account is ${profile.status}`,
                    status: profile.status,
                },
                403
            );
        }

        // --- 5. Log the login event ---
        await supabaseAdmin.from("usage_logs").insert({
            user_id: user.id,
            action: "login",
            metadata: {
                plan: profile.plan,
                status: profile.status,
                timestamp: new Date().toISOString(),
            },
        });

        // --- 6. Return token + user profile ---
        return corsJson({
            token,
            user: {
                email: profile.email,
                isPaid: profile.is_paid,
                plan: profile.plan,
                status: profile.status,
                subscriptionEnds: profile.updated_at || null,
            },
        });
    } catch (error) {
        console.error("Error in /api/login:", error);
        return corsJson(
            {
                error: error instanceof Error ? error.message : "Internal server error",
            },
            500
        );
    }
}
