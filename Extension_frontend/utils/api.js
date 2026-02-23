/**
 * API Utility Module
 * 
 * Centralized fetch wrapper for all backend communication.
 */

const API_BASE = "http://localhost:3000";

/**
 * Helper to build headers with optional auth token and mandatory device ID.
 */
function getHeaders(token = null, deviceId = null) {
    const headers = {
        "Content-Type": "application/json",
    };
    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }
    if (deviceId) {
        headers["x-device-id"] = deviceId;
    }
    return headers;
}

/**
 * Login with email and password.
 */
async function apiLogin(email, password, deviceId) {
    const res = await fetch(`${API_BASE}/api/login`, {
        method: "POST",
        headers: getHeaders(null, deviceId),
        body: JSON.stringify({ email, password }),
    });

    const data = await res.json();
    if (!res.ok) {
        const err = new Error(data.error || `Login failed (${res.status})`);
        err.status = res.status;
        throw err;
    }
    return data;
}

/**
 * Verify an existing JWT token.
 */
async function apiVerify(token, deviceId) {
    const res = await fetch(`${API_BASE}/api/verify`, {
        method: "POST",
        headers: getHeaders(token, deviceId),
        // Send empty body as backend may try to parse it
        body: JSON.stringify({}),
    });

    const data = await res.json();
    if (!res.ok) {
        // If 403, we still want the data (for plan/error info)
        if (res.status === 403) {
            return { ...data, status: 403 };
        }
        const err = new Error(data.error || `Verification failed (${res.status})`);
        err.status = res.status;
        throw err;
    }
    return data;
}

/**
 * Get user profile data.
 */
async function apiGetProfile(token, deviceId) {
    const res = await fetch(`${API_BASE}/api/profile`, {
        method: "GET",
        headers: getHeaders(token, deviceId),
    });

    const data = await res.json();
    if (!res.ok) {
        const err = new Error(data.error || `Profile fetch failed (${res.status})`);
        err.status = res.status;
        throw err;
    }
    return data;
}
