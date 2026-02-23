/**
 * Background Service Worker (Manifest V3)
 *
 * ARCHITECTURE:
 *   background.js = state manager (persistent via chrome.storage.local)
 *   popup.js      = UI only (temporary, sends messages here)
 *   backend       = authority (login, verify, profile)
 *
 * MESSAGE TYPES:
 *   GET_AUTH_STATUS  → returns cached { token, profile } instantly
 *   LOGIN            → authenticates → caches token + profile → responds
 *   LOGOUT           → clears all cached data → responds
 *   REFRESH_PROFILE  → re-fetches profile from backend → updates cache → responds
 */

// ==================== Config ====================

const API_BASE = "http://localhost:3000";
const VERIFY_ALARM_NAME = "verify_session";
const VERIFY_INTERVAL_MINUTES = 30;

// ==================== Inline API Helpers ====================
// Service workers can't import scripts, so API functions live here.

function buildHeaders(token = null, deviceId = null) {
    const h = { "Content-Type": "application/json" };
    if (token) h["Authorization"] = `Bearer ${token}`;
    if (deviceId) h["x-device-id"] = deviceId;
    return h;
}

async function apiLogin(email, password, deviceId) {
    const res = await fetch(`${API_BASE}/api/login`, {
        method: "POST",
        headers: buildHeaders(null, deviceId),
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

async function apiGetProfile(token, deviceId) {
    const res = await fetch(`${API_BASE}/api/profile`, {
        method: "GET",
        headers: buildHeaders(token, deviceId),
    });
    const data = await res.json();
    if (!res.ok) {
        const err = new Error(data.error || `Profile failed (${res.status})`);
        err.status = res.status;
        throw err;
    }
    return data;
}

async function apiVerify(token, deviceId) {
    const res = await fetch(`${API_BASE}/api/verify`, {
        method: "POST",
        headers: buildHeaders(token, deviceId),
        body: JSON.stringify({}),
    });
    const data = await res.json();
    if (!res.ok && res.status !== 403) {
        const err = new Error(data.error || `Verify failed (${res.status})`);
        err.status = res.status;
        throw err;
    }
    return data;
}

// ==================== Device ID ====================

async function getDeviceId() {
    const result = await chrome.storage.local.get(["device_id"]);
    if (result.device_id) return result.device_id;
    const newId = crypto.randomUUID();
    await chrome.storage.local.set({ device_id: newId });
    return newId;
}

// ==================== Installation ====================

chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === "install") {
        console.log("[BG] Extension installed.");
    } else if (details.reason === "update") {
        console.log("[BG] Extension updated to", chrome.runtime.getManifest().version);
    }

    // Set up periodic verification alarm
    chrome.alarms.create(VERIFY_ALARM_NAME, {
        periodInMinutes: VERIFY_INTERVAL_MINUTES,
    });
});

// ==================== Alarm Handler (Lazy Verification) ====================

chrome.alarms.onAlarm.addListener(async (alarm) => {
    if (alarm.name !== VERIFY_ALARM_NAME) return;

    console.log("[BG] Periodic verification triggered.");
    const { auth_token: token } = await chrome.storage.local.get(["auth_token"]);
    if (!token) return; // Not logged in, nothing to verify

    try {
        const deviceId = await getDeviceId();
        const profile = await apiGetProfile(token, deviceId);
        await chrome.storage.local.set({
            cached_profile: profile,
            last_verified: Date.now(),
        });
        console.log("[BG] Background verification OK:", profile.email);
    } catch (err) {
        console.warn("[BG] Background verification failed:", err.message);
        if (err.status === 401) {
            // Token expired — clear everything
            await chrome.storage.local.remove(["auth_token", "user_data", "cached_profile", "last_verified"]);
            console.log("[BG] Token expired. Cleared auth data.");
        }
    }
});

// ==================== Message Handler ====================

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const { type } = message;

    if (type === "GET_AUTH_STATUS") {
        handleGetAuthStatus().then(sendResponse);
        return true; // async
    }

    if (type === "LOGIN") {
        handleLogin(message.email, message.password).then(sendResponse);
        return true;
    }

    if (type === "LOGOUT") {
        handleLogout().then(sendResponse);
        return true;
    }

    if (type === "REFRESH_PROFILE") {
        handleRefreshProfile().then(sendResponse);
        return true;
    }
});

// ==================== Message Handlers ====================

/**
 * GET_AUTH_STATUS: Returns cached auth state instantly.
 * No network calls — pure storage read.
 */
async function handleGetAuthStatus() {
    try {
        const data = await chrome.storage.local.get([
            "auth_token", "cached_profile", "last_verified"
        ]);

        if (!data.auth_token) {
            return { success: false, reason: "no_token" };
        }

        return {
            success: true,
            token: data.auth_token,
            profile: data.cached_profile || null,
            lastVerified: data.last_verified || null,
        };
    } catch (err) {
        return { success: false, reason: err.message };
    }
}

/**
 * LOGIN: Authenticates with backend, caches token + profile.
 */
async function handleLogin(email, password) {
    try {
        const deviceId = await getDeviceId();

        // Step 1: Authenticate
        const loginData = await apiLogin(email, password, deviceId);
        console.log("[BG] Login successful for:", email);

        // Step 2: Store token immediately
        await chrome.storage.local.set({
            auth_token: loginData.token,
            user_data: loginData.user,
        });

        // Step 3: Register device session (non-blocking)
        try {
            await apiVerify(loginData.token, deviceId);
            console.log("[BG] Device session registered.");
        } catch (verifyErr) {
            console.warn("[BG] Device session registration:", verifyErr.message);
        }

        // Step 4: Fetch full profile and cache it
        const profile = await apiGetProfile(loginData.token, deviceId);
        await chrome.storage.local.set({
            cached_profile: profile,
            last_verified: Date.now(),
        });

        return { success: true, profile };
    } catch (err) {
        console.error("[BG] Login failed:", err.message);
        return {
            success: false,
            error: err.message,
            isNetworkError: err.message.includes("Failed to fetch") || err.message.includes("NetworkError"),
        };
    }
}

/**
 * LOGOUT: Clears all auth data.
 */
async function handleLogout() {
    await chrome.storage.local.remove([
        "auth_token", "user_data", "cached_profile", "last_verified"
    ]);
    console.log("[BG] Logged out. All auth data cleared.");
    return { success: true };
}

/**
 * REFRESH_PROFILE: Re-fetches profile from backend and updates cache.
 */
async function handleRefreshProfile() {
    try {
        const { auth_token: token } = await chrome.storage.local.get(["auth_token"]);
        if (!token) {
            return { success: false, reason: "no_token" };
        }

        const deviceId = await getDeviceId();
        const profile = await apiGetProfile(token, deviceId);

        await chrome.storage.local.set({
            cached_profile: profile,
            last_verified: Date.now(),
        });

        console.log("[BG] Profile refreshed:", profile.email);
        return { success: true, profile };
    } catch (err) {
        console.error("[BG] Refresh failed:", err.message);

        if (err.status === 401) {
            await chrome.storage.local.remove(["auth_token", "user_data", "cached_profile", "last_verified"]);
            return { success: false, reason: "token_expired" };
        }

        return { success: false, reason: err.message };
    }
}
