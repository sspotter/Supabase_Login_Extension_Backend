import { NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { corsJson, handleCorsPreFlight } from "@/lib/cors";

/**
 * ADMIN API: Manage users
 * ⚠️ This should ideally be protected by a secure admin-only check.
 * For this demo, we'll assume it's protected by network/secret.
 */

// GET: List all users
export async function GET(req: NextRequest) {
    try {
        const { data: users, error } = await supabaseAdmin
            .from("users")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Error fetching users:", error);
            return corsJson({ error: error.message }, 500);
        }

        // Get active session counts for all users in one go
        const { data: sessionCounts, error: sessionError } = await supabaseAdmin
            .from("sessions")
            .select("user_id")
            .eq("is_active", true);

        if (!sessionError && sessionCounts) {
            // Map session counts to users
            const countMap = sessionCounts.reduce((acc: any, s: any) => {
                acc[s.user_id] = (acc[s.user_id] || 0) + 1;
                return acc;
            }, {});

            const usersWithSessions = users.map((u: any) => ({
                ...u,
                active_sessions: countMap[u.id] || 0
            }));

            return corsJson(usersWithSessions);
        }

        return corsJson(users);
    } catch (error) {
        console.error("Internal server error in admin GET:", error);
        return corsJson({ error: "Internal server error" }, 500);
    }
}

// PATCH: Update a user's plan or status
export async function PATCH(req: NextRequest) {
    try {
        const body = await req.json();
        const { userId, updates } = body;

        console.log(`[Admin API] PATCH users/ - userId: ${userId}, updates:`, JSON.stringify(updates));

        if (!userId || !updates) {
            console.error("[Admin API] Error: Missing userId or updates", body);
            return corsJson({ error: "Missing userId or updates" }, 400);
        }

        // --- Case 1: Special Actions (e.g., force_logout) ---
        const { action } = body;
        if (action === "force_logout") {
            const { error: logoutError } = await supabaseAdmin
                .from("sessions")
                .update({ is_active: false })
                .eq("user_id", userId);

            if (logoutError) {
                console.error("Error in force_logout:", logoutError);
                return corsJson({ error: logoutError.message }, 500);
            }
            return corsJson({ success: true, message: "All sessions invalidated" });
        }

        // --- Case 2: Direct updates to user fields ---
        // Explicitly allow only certain fields
        const allowedUpdates: any = {};
        if (updates.plan) allowedUpdates.plan = updates.plan;
        if (updates.status) allowedUpdates.status = updates.status;
        if (updates.hasOwnProperty("is_paid")) allowedUpdates.is_paid = updates.is_paid;
        if (updates.hasOwnProperty("is_active")) allowedUpdates.is_active = updates.is_active;
        if (updates.hasOwnProperty("max_devices")) allowedUpdates.max_devices = updates.max_devices;

        if (Object.keys(allowedUpdates).length === 0) {
            return corsJson({ error: "No valid update fields provided" }, 400);
        }

        console.log(`[Admin API] Attempting database update for user ${userId} with fields:`, JSON.stringify(allowedUpdates));

        const { data: updatedUser, error } = await supabaseAdmin
            .from("users")
            .update(allowedUpdates)
            .eq("id", userId)
            .select()
            .maybeSingle();

        if (error) {
            console.error("[Admin API] Database error updating user:", error);
            return corsJson({ error: error.message }, 500);
        }

        if (!updatedUser) {
            console.error(`[Admin API] 404 Error: User with ID ${userId} not found or no changes applied. Database check may be needed.`);
            console.error(`[Admin API] Updates attempted:`, JSON.stringify(allowedUpdates));
            return corsJson({ error: "User not found or no changes applied" }, 404);
        }

        return corsJson(updatedUser);
    } catch (error) {
        console.error("Internal server error in admin PATCH:", error);
        return corsJson({ error: "Internal server error" }, 500);
    }
}

// OPTIONS: Handle CORS preflight
export async function OPTIONS() {
    return handleCorsPreFlight();
}
