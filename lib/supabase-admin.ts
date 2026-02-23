import { createClient } from "@supabase/supabase-js";

/**
 * Supabase Admin Client — uses the SERVICE ROLE KEY.
 * 
 * ⚠️ This client bypasses RLS and has full database access.
 * It must ONLY be used on the server (Vercel API routes).
 * NEVER expose this client or the service role key to the extension.
 */

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const isConfigured = supabaseUrl && supabaseServiceRoleKey && supabaseServiceRoleKey !== "your_service_role_key_here";

if (!isConfigured) {
    console.error(
        "❌ SUPABASE CONFIGURATION ERROR:\n" +
        "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in backend/.env.local\n" +
        "Check your environment variables and restart the server."
    );
}

export const supabaseAdmin = createClient(
    supabaseUrl || "https://placeholder.supabase.co",
    supabaseServiceRoleKey || "placeholder",
    {
        auth: {
            autoRefreshToken: false,
            persistSession: false,
        },
    }
);
