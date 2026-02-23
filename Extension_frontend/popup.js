/**
 * Popup Controller — Pure UI
 *
 * ZERO direct API calls. All auth logic lives in background.js.
 * This file only:
 *   1. Sends messages to background.js
 *   2. Renders the UI based on responses
 *
 * Flow on popup open:
 *   → sendMessage("GET_AUTH_STATUS")
 *   → background returns cached { token, profile } instantly
 *   → show UI from cache (< 50ms, no loading spinner)
 *   → silently sendMessage("REFRESH_PROFILE") for freshness
 */

// ==================== DOM Elements ====================
const views = {
    loading: document.getElementById("view-loading"),
    login: document.getElementById("view-login"),
    dashboard: document.getElementById("view-dashboard"),
    paywall: document.getElementById("view-paywall"),
    advanced: document.getElementById("view-advanced"),
    error: document.getElementById("view-error"),
};

let currentUserProfile = null;

const loginForm = document.getElementById("login-form");
const loginBtn = document.getElementById("login-btn");
const loginBtnText = document.getElementById("login-btn-text");
const loginBtnSpinner = document.getElementById("login-btn-spinner");
const loginAlert = document.getElementById("login-alert");
const loginErrorText = document.getElementById("login-error-text");

const logoutBtn = document.getElementById("logout-btn");
const refreshBtn = document.getElementById("refresh-btn");
const openAdvancedBtn = document.getElementById("open-advanced-btn");
const advancedBackBtn = document.getElementById("advanced-back-btn");
const paywallLogoutBtn = document.getElementById("paywall-logout-btn");
const paywallRefreshBtn = document.getElementById("paywall-refresh-btn");
const retryBtn = document.getElementById("retry-btn");
const errorLogoutBtn = document.getElementById("error-logout-btn");
const errorMessage = document.getElementById("error-message");

const dashAvatar = document.getElementById("dash-avatar");
const dashEmail = document.getElementById("dash-email");
const dashPlan = document.getElementById("dash-plan");
const dashPlanValue = document.getElementById("dash-plan-value");
const dashDevices = document.getElementById("dash-devices");
const dashStatusValue = document.getElementById("dash-status-value");
const dashStatus = document.getElementById("dash-status");
const dashSince = document.getElementById("dash-since");

// ==================== View Management ====================

function showView(viewName) {
    Object.entries(views).forEach(([name, el]) => {
        if (name === viewName) {
            el.classList.add("active");
        } else {
            el.classList.remove("active");
        }
    });
}

// ==================== Login Form Helpers ====================

function showLoginError(message) {
    loginErrorText.textContent = message;
    loginAlert.classList.add("show");
}

function hideLoginError() {
    loginAlert.classList.remove("show");
}

function setLoginLoading(isLoading) {
    loginBtn.disabled = isLoading;
    loginBtnText.textContent = isLoading ? "Signing in..." : "Sign In";
    loginBtnSpinner.classList.toggle("hidden", !isLoading);
}

// ==================== Dashboard Population ====================

function populateDashboard(profile) {
    currentUserProfile = profile;

    const email = profile.email || "User";
    dashAvatar.textContent = email.charAt(0).toUpperCase();
    dashEmail.innerHTML = `${email} ${profile.isPaid ? '<span class="pro-badge">PRO</span>' : ''}`;

    // Advanced button
    openAdvancedBtn.innerHTML = profile.isPaid
        ? "⚙️ Advanced Settings"
        : "🔒 Advanced Settings (PRO)";

    // Plan badge
    const plan = (profile.plan || "free").toLowerCase();
    dashPlan.textContent = plan.charAt(0).toUpperCase() + plan.slice(1) + " Plan";
    dashPlan.className = "user-plan plan-" + plan;
    dashPlanValue.textContent = plan.charAt(0).toUpperCase() + plan.slice(1);

    // Status (uses isActive boolean, falls back to status string)
    const isActive = profile.isActive !== undefined ? profile.isActive : (profile.status === "active");
    const statusText = isActive ? "Active" : "Inactive";
    const statusClass = isActive ? "active" : "inactive";
    dashStatusValue.textContent = statusText;
    dashStatus.className = `status-badge status-${statusClass}`;
    dashStatus.innerHTML = `<span>●</span> ${statusText}`;

    // Devices
    if (profile.limits) {
        const current = profile.limits.sessions ?? 0;
        const max = profile.limits.maxDevices ?? 1;
        dashDevices.textContent = `${current} / ${max}`;
    }

    // Member since
    if (profile.created_at) {
        const date = new Date(profile.created_at);
        dashSince.textContent = date.toLocaleDateString("en-US", {
            month: "short", day: "numeric", year: "numeric",
        });
    }
}

/**
 * Route to the correct view based on the user profile.
 */
function routeByProfile(profile) {
    populateDashboard(profile);
    if (profile.isPaid || profile.plan !== "free") {
        showView("dashboard");
    } else {
        showView("paywall");
    }
}

// ==================== Auth Flow (Message-Based) ====================

/**
 * INIT: Ask background for cached auth state.
 * Shows UI instantly from cache, then silently refreshes.
 */
async function init() {
    try {
        const response = await chrome.runtime.sendMessage({ type: "GET_AUTH_STATUS" });

        if (!response || !response.success) {
            // No token — show login immediately (no loading screen!)
            showView("login");
            return;
        }

        // We have a cached profile — show it instantly
        if (response.profile) {
            routeByProfile(response.profile);

            // Silently refresh in the background for freshness
            chrome.runtime.sendMessage({ type: "REFRESH_PROFILE" }, (freshResponse) => {
                if (freshResponse && freshResponse.success && freshResponse.profile) {
                    // Update UI if data changed
                    routeByProfile(freshResponse.profile);
                } else if (freshResponse && freshResponse.reason === "token_expired") {
                    // Token expired during refresh — go to login
                    showView("login");
                }
            });
            return;
        }

        // Token exists but no cached profile — show loading, fetch profile
        showView("loading");
        const refreshResponse = await chrome.runtime.sendMessage({ type: "REFRESH_PROFILE" });

        if (refreshResponse && refreshResponse.success) {
            routeByProfile(refreshResponse.profile);
        } else if (refreshResponse && refreshResponse.reason === "token_expired") {
            showView("login");
        } else {
            errorMessage.textContent = "Could not connect to the server. Please try again.";
            showView("error");
        }

    } catch (err) {
        console.error("[Popup] Init error:", err);
        showView("login");
    }
}

/**
 * LOGIN: Send credentials to background for authentication.
 */
async function handleLogin(e) {
    e.preventDefault();
    hideLoginError();
    setLoginLoading(true);

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    if (!email || !password) {
        showLoginError("Please enter both email and password.");
        setLoginLoading(false);
        return;
    }

    try {
        const response = await chrome.runtime.sendMessage({
            type: "LOGIN",
            email,
            password,
        });

        if (response && response.success) {
            routeByProfile(response.profile);
        } else {
            const msg = response?.isNetworkError
                ? "Cannot connect to server. Is the backend running?"
                : (response?.error || "Login failed. Please try again.");
            showLoginError(msg);
        }
    } catch (err) {
        showLoginError("Extension error. Please try again.");
    } finally {
        setLoginLoading(false);
    }
}

/**
 * LOGOUT: Tell background to clear everything.
 */
async function handleLogout() {
    currentUserProfile = null;
    await chrome.runtime.sendMessage({ type: "LOGOUT" });
    showView("login");

    document.getElementById("email").value = "";
    document.getElementById("password").value = "";
    hideLoginError();
}

/**
 * REFRESH: Re-fetch profile from backend via background.
 */
async function handleRefresh() {
    showView("loading");

    try {
        const response = await chrome.runtime.sendMessage({ type: "REFRESH_PROFILE" });

        if (response && response.success) {
            routeByProfile(response.profile);
        } else if (response && response.reason === "token_expired") {
            showView("login");
        } else if (response && response.reason === "no_token") {
            showView("login");
        } else {
            errorMessage.textContent = "Could not refresh profile. Please try again.";
            showView("error");
        }
    } catch (err) {
        errorMessage.textContent = "Connection error. Please try again.";
        showView("error");
    }
}

// ==================== Advanced Page (Gating) ====================

function handleOpenAdvanced() {
    if (!currentUserProfile) return;

    showView("advanced");

    const content = document.getElementById("advanced-content");
    const locked = document.getElementById("advanced-locked");
    const isPaid = (currentUserProfile.isPaid === true);

    if (isPaid) {
        content.classList.remove("hidden");
        locked.classList.add("hidden");
    } else {
        content.classList.add("hidden");
        locked.classList.remove("hidden");
    }
}

function handleBackToDashboard() {
    showView("dashboard");
}

// ==================== Event Listeners ====================

loginForm.addEventListener("submit", handleLogin);
logoutBtn.addEventListener("click", handleLogout);
refreshBtn.addEventListener("click", handleRefresh);
openAdvancedBtn.addEventListener("click", handleOpenAdvanced);
advancedBackBtn.addEventListener("click", handleBackToDashboard);

paywallLogoutBtn.addEventListener("click", handleLogout);
paywallRefreshBtn.addEventListener("click", handleRefresh);
retryBtn.addEventListener("click", handleRefresh);
errorLogoutBtn.addEventListener("click", handleLogout);

// ==================== Start ====================
document.addEventListener("DOMContentLoaded", init);
