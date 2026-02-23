import { NextResponse } from "next/server";

/**
 * CORS headers for cross-origin requests from the Chrome extension.
 * 
 * In production, you should restrict ALLOWED_ORIGIN to your
 * extension's origin (chrome-extension://YOUR_EXTENSION_ID).
 */

const allowedOrigin = process.env.ALLOWED_ORIGIN || "*";

export const corsHeaders = {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, x-device-id",
};

/**
 * Handle CORS preflight (OPTIONS) request.
 */
export function handleCorsPreFlight() {
    return new NextResponse(null, {
        status: 204,
        headers: corsHeaders,
    });
}

/**
 * Create a JSON response with CORS headers attached.
 */
export function corsJson(data: unknown, status: number = 200) {
    return NextResponse.json(data, {
        status,
        headers: corsHeaders,
    });
}
