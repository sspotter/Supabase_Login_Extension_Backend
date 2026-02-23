"use client";

import { useState, useEffect } from "react";
import { createClient, Session } from "@supabase/supabase-js";

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface ApiResult {
    status: number;
    data: Record<string, unknown>;
    time: number;
}

export default function TestPage() {
    const [session, setSession] = useState<Session | null>(null);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [authLoading, setAuthLoading] = useState(false);
    const [authError, setAuthError] = useState("");
    const [authSuccess, setAuthSuccess] = useState("");

    // API test state
    const [verifyResult, setVerifyResult] = useState<ApiResult | null>(null);
    const [profileResult, setProfileResult] = useState<ApiResult | null>(null);
    const [verifyLoading, setVerifyLoading] = useState(false);
    const [profileLoading, setProfileLoading] = useState(false);
    const [testDeviceId, setTestDeviceId] = useState("dashboard-test-device");
    const [customToken, setCustomToken] = useState("");
    const [useCustomAuth, setUseCustomAuth] = useState(true);

    useEffect(() => {
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session);
        });

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
            setSession(session);
        });

        return () => subscription.unsubscribe();
    }, []);

    // --- Auth Actions ---
    const handleSignIn = async () => {
        setAuthLoading(true);
        setAuthError("");
        setAuthSuccess("");

        try {
            if (useCustomAuth) {
                const res = await fetch("/api/auth/login", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email, password, device_id: testDeviceId }),
                });
                const data = await res.json();

                if (!res.ok) {
                    setAuthError(data.error || "Backend login failed");
                } else {
                    setCustomToken(data.token);
                    setAuthSuccess("Signed in via Backend API!");
                    await supabase.auth.signInWithPassword({ email, password });
                }
            } else {
                const { error } = await supabase.auth.signInWithPassword({ email, password });
                if (error) {
                    setAuthError(error.message);
                } else {
                    setAuthSuccess("Signed in to Supabase!");
                }
            }
        } catch (err) {
            setAuthError(err instanceof Error ? err.message : "Connection error");
        }
        setAuthLoading(false);
    };

    const handleSignUp = async () => {
        setAuthLoading(true);
        setAuthError("");
        setAuthSuccess("");
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) {
            setAuthError(error.message);
        } else {
            setAuthSuccess("Signed up! Check your email to confirm.");
        }
        setAuthLoading(false);
    };

    const handleSignOut = async () => {
        await supabase.auth.signOut();
        setVerifyResult(null);
        setProfileResult(null);
        setAuthSuccess("");
        setAuthError("");
    };

    // --- API Test Actions ---
    const testVerify = async () => {
        if (!session) return;
        setVerifyLoading(true);
        const start = performance.now();
        try {
            const res = await fetch("/api/verify", {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${customToken || session.access_token}`,
                    "Content-Type": "application/json",
                    "x-device-id": testDeviceId,
                },
            });
            const data = await res.json();
            setVerifyResult({
                status: res.status,
                data,
                time: Math.round(performance.now() - start),
            });
        } catch (err) {
            setVerifyResult({
                status: 0,
                data: { error: err instanceof Error ? err.message : "Network error" },
                time: Math.round(performance.now() - start),
            });
        }
        setVerifyLoading(false);
    };

    const testProfile = async () => {
        if (!session) return;
        setProfileLoading(true);
        const start = performance.now();
        try {
            const res = await fetch("/api/profile", {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${customToken || session.access_token}`,
                    "Content-Type": "application/json",
                    "x-device-id": testDeviceId,
                },
            });
            const data = await res.json();
            setProfileResult({
                status: res.status,
                data,
                time: Math.round(performance.now() - start),
            });
        } catch (err) {
            setProfileResult({
                status: 0,
                data: { error: err instanceof Error ? err.message : "Network error" },
                time: Math.round(performance.now() - start),
            });
        }
        setProfileLoading(false);
    };

    const testInvalidToken = async () => {
        setVerifyLoading(true);
        const start = performance.now();
        try {
            const res = await fetch("/api/verify", {
                method: "POST",
                headers: {
                    Authorization: "Bearer invalid_token_12345",
                    "Content-Type": "application/json",
                    "x-device-id": testDeviceId,
                },
            });
            const data = await res.json();
            setVerifyResult({
                status: res.status,
                data,
                time: Math.round(performance.now() - start),
            });
        } catch (err) {
            setVerifyResult({
                status: 0,
                data: { error: err instanceof Error ? err.message : "Network error" },
                time: Math.round(performance.now() - start),
            });
        }
        setVerifyLoading(false);
    };

    const getStatusColor = (status: number) => {
        if (status >= 200 && status < 300) return "#22c55e";
        if (status >= 400 && status < 500) return "#f59e0b";
        if (status >= 500) return "#ef4444";
        return "#94a3b8";
    };

    return (
        <div style={styles.page}>
            <div style={styles.container}>
                {/* Header */}
                <div style={styles.header}>
                    <h1 style={styles.title}>🔐 API Test Dashboard</h1>
                    <p style={styles.subtitle}>
                        Test your authentication and API endpoints before building
                    </p>
                </div>

                {/* Auth Section */}
                <div style={styles.section}>
                    <h2 style={styles.sectionTitle}>
                        <span style={styles.badge}>Step 1</span> Authentication
                    </h2>

                    {!session ? (
                        <div style={styles.card}>
                            <div style={styles.formGroup}>
                                <label style={styles.label}>Email</label>
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="user@example.com"
                                    style={styles.input}
                                />
                            </div>
                            <div style={styles.formGroup}>
                                <label style={styles.label}>Password</label>
                                <input
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    style={styles.input}
                                />
                            </div>
                            <div style={styles.formGroup}>
                                <label style={{ ...styles.label, display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                                    <input
                                        type="checkbox"
                                        checked={useCustomAuth}
                                        onChange={(e) => setUseCustomAuth(e.target.checked)}
                                        style={{ marginRight: '0.5rem' }}
                                    />
                                    Use Backend API Login (Recommended)
                                </label>
                            </div>
                            <div style={styles.buttonRow}>
                                <button
                                    onClick={handleSignIn}
                                    disabled={authLoading}
                                    style={{ ...styles.btn, ...styles.btnPrimary }}
                                >
                                    {authLoading ? "..." : "Sign In"}
                                </button>
                                <button
                                    onClick={handleSignUp}
                                    disabled={authLoading}
                                    style={{ ...styles.btn, ...styles.btnSecondary }}
                                >
                                    {authLoading ? "..." : "Sign Up"}
                                </button>
                            </div>

                            {authError && (
                                <div style={styles.errorBox}>❌ {authError}</div>
                            )}
                            {authSuccess && (
                                <div style={styles.successBox}>✅ {authSuccess}</div>
                            )}
                        </div>
                    ) : (
                        <div style={styles.card}>
                            <div style={styles.sessionInfo}>
                                <div style={styles.sessionRow}>
                                    <span style={styles.sessionLabel}>Logged in as</span>
                                    <span style={styles.sessionValue}>
                                        {session.user.email}
                                    </span>
                                </div>
                                <div style={styles.sessionRow}>
                                    <span style={styles.sessionLabel}>Test Device ID</span>
                                    <input
                                        type="text"
                                        value={testDeviceId}
                                        onChange={(e) => setTestDeviceId(e.target.value)}
                                        style={{ ...styles.input, padding: '0.2rem 0.5rem', width: 'auto', fontSize: '0.75rem', height: '24px' }}
                                    />
                                </div>
                                <div style={styles.sessionRow}>
                                    <span style={styles.sessionLabel}>User ID</span>
                                    <code style={styles.code}>
                                        {session.user.id.slice(0, 12)}...
                                    </code>
                                </div>
                                <div style={styles.sessionRow}>
                                    <span style={styles.sessionLabel}>Token expires</span>
                                    <span style={styles.sessionValue}>
                                        {new Date(session.expires_at! * 1000).toLocaleTimeString()}
                                    </span>
                                </div>
                            </div>

                            {/* JWT Preview */}
                            <details style={styles.details}>
                                <summary style={styles.summary}>
                                    🔑 View JWT Access Token
                                </summary>
                                <pre style={styles.tokenPre}>
                                    {session.access_token}
                                </pre>
                            </details>

                            <button
                                onClick={handleSignOut}
                                style={{ ...styles.btn, ...styles.btnDanger }}
                            >
                                Sign Out
                            </button>
                        </div>
                    )}
                </div>

                {/* API Tests Section */}
                <div style={styles.section}>
                    <h2 style={styles.sectionTitle}>
                        <span style={styles.badge}>Step 2</span> Test API Endpoints
                    </h2>

                    {!session ? (
                        <div style={styles.disabledCard}>
                            <p style={styles.disabledText}>
                                ⬆️ Sign in first to test the APIs
                            </p>
                        </div>
                    ) : (
                        <div style={styles.apiGrid}>
                            {/* Verify Endpoint */}
                            <div style={styles.apiCard}>
                                <div style={styles.apiHeader}>
                                    <span style={styles.methodBadge}>POST</span>
                                    <code style={styles.endpoint}>/api/verify</code>
                                </div>
                                <p style={styles.apiDesc}>
                                    Verifies JWT, checks plan & status, logs usage
                                </p>
                                <div style={styles.buttonRow}>
                                    <button
                                        onClick={testVerify}
                                        disabled={verifyLoading}
                                        style={{ ...styles.btn, ...styles.btnPrimary }}
                                    >
                                        {verifyLoading ? "Testing..." : "Test with Valid Token"}
                                    </button>
                                    <button
                                        onClick={testInvalidToken}
                                        disabled={verifyLoading}
                                        style={{ ...styles.btn, ...styles.btnWarning }}
                                    >
                                        {verifyLoading ? "..." : "Test Invalid Token"}
                                    </button>
                                </div>
                                {verifyResult && (
                                    <div style={styles.resultBox}>
                                        <div style={styles.resultHeader}>
                                            <span
                                                style={{
                                                    ...styles.statusBadge,
                                                    backgroundColor: getStatusColor(verifyResult.status),
                                                }}
                                            >
                                                {verifyResult.status}
                                            </span>
                                            <span style={styles.responseTime}>
                                                {verifyResult.time}ms
                                            </span>
                                        </div>
                                        <pre style={styles.resultPre}>
                                            {JSON.stringify(verifyResult.data, null, 2)}
                                        </pre>
                                    </div>
                                )}
                            </div>

                            {/* Profile Endpoint */}
                            <div style={styles.apiCard}>
                                <div style={styles.apiHeader}>
                                    <span
                                        style={{
                                            ...styles.methodBadge,
                                            backgroundColor: "#22c55e",
                                        }}
                                    >
                                        GET
                                    </span>
                                    <code style={styles.endpoint}>/api/profile</code>
                                </div>
                                <p style={styles.apiDesc}>
                                    Returns user profile, plan, status & device count
                                </p>
                                <button
                                    onClick={testProfile}
                                    disabled={profileLoading}
                                    style={{ ...styles.btn, ...styles.btnPrimary }}
                                >
                                    {profileLoading ? "Testing..." : "Test Profile Endpoint"}
                                </button>
                                {profileResult && (
                                    <div style={styles.resultBox}>
                                        <div style={styles.resultHeader}>
                                            <span
                                                style={{
                                                    ...styles.statusBadge,
                                                    backgroundColor: getStatusColor(
                                                        profileResult.status
                                                    ),
                                                }}
                                            >
                                                {profileResult.status}
                                            </span>
                                            <span style={styles.responseTime}>
                                                {profileResult.time}ms
                                            </span>
                                        </div>
                                        <pre style={styles.resultPre}>
                                            {JSON.stringify(profileResult.data, null, 2)}
                                        </pre>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Architecture Info */}
                <div style={styles.section}>
                    <h2 style={styles.sectionTitle}>
                        <span style={styles.badge}>Info</span> Security Architecture
                    </h2>
                    <div style={styles.card}>
                        <div style={styles.archFlow}>
                            <div style={styles.archStep}>
                                <span style={styles.archIcon}>🧩</span>
                                <span>Extension (anon key)</span>
                            </div>
                            <span style={styles.archArrow}>→</span>
                            <div style={styles.archStep}>
                                <span style={styles.archIcon}>🔑</span>
                                <span>Supabase Auth (JWT)</span>
                            </div>
                            <span style={styles.archArrow}>→</span>
                            <div style={styles.archStep}>
                                <span style={styles.archIcon}>🚀</span>
                                <span>Vercel Backend</span>
                            </div>
                            <span style={styles.archArrow}>→</span>
                            <div style={styles.archStep}>
                                <span style={styles.archIcon}>🛡️</span>
                                <span>Service Role (verify)</span>
                            </div>
                        </div>
                        <div style={{ marginTop: '1rem', fontSize: '0.85rem', color: '#94a3b8', textAlign: 'center' }}>
                            ⚠️ Ensure <code>SUPABASE_SERVICE_ROLE_KEY</code> is set in <code>backend/.env.local</code> and the server is restarted.
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

// --- Inline Styles ---
const styles: Record<string, React.CSSProperties> = {
    page: {
        minHeight: "100vh",
        background: "linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)",
        padding: "2rem 1rem",
        fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        color: "#e2e8f0",
    },
    container: {
        maxWidth: "900px",
        margin: "0 auto",
    },
    header: {
        textAlign: "center",
        marginBottom: "2.5rem",
    },
    title: {
        fontSize: "2.25rem",
        fontWeight: 800,
        background: "linear-gradient(135deg, #60a5fa, #a78bfa)",
        WebkitBackgroundClip: "text",
        WebkitTextFillColor: "transparent",
        margin: "0 0 0.5rem",
    },
    subtitle: {
        color: "#94a3b8",
        fontSize: "1rem",
        margin: 0,
    },
    section: {
        marginBottom: "2rem",
    },
    sectionTitle: {
        fontSize: "1.25rem",
        fontWeight: 700,
        marginBottom: "1rem",
        display: "flex",
        alignItems: "center",
        gap: "0.75rem",
    },
    badge: {
        fontSize: "0.7rem",
        fontWeight: 700,
        textTransform: "uppercase" as const,
        padding: "0.25rem 0.6rem",
        borderRadius: "9999px",
        background: "linear-gradient(135deg, #3b82f6, #8b5cf6)",
        color: "white",
        letterSpacing: "0.05em",
    },
    card: {
        background: "rgba(30, 41, 59, 0.8)",
        backdropFilter: "blur(12px)",
        border: "1px solid rgba(148, 163, 184, 0.15)",
        borderRadius: "1rem",
        padding: "1.5rem",
    },
    formGroup: {
        marginBottom: "1rem",
    },
    label: {
        display: "block",
        fontSize: "0.85rem",
        fontWeight: 600,
        color: "#94a3b8",
        marginBottom: "0.4rem",
    },
    input: {
        width: "100%",
        padding: "0.75rem 1rem",
        borderRadius: "0.5rem",
        border: "1px solid rgba(148, 163, 184, 0.25)",
        background: "rgba(15, 23, 42, 0.6)",
        color: "#e2e8f0",
        fontSize: "1rem",
        outline: "none",
        boxSizing: "border-box" as const,
    },
    buttonRow: {
        display: "flex",
        gap: "0.75rem",
        flexWrap: "wrap" as const,
    },
    btn: {
        padding: "0.65rem 1.25rem",
        borderRadius: "0.5rem",
        border: "none",
        fontWeight: 600,
        fontSize: "0.9rem",
        cursor: "pointer",
        transition: "all 0.2s",
    },
    btnPrimary: {
        background: "linear-gradient(135deg, #3b82f6, #2563eb)",
        color: "white",
    },
    btnSecondary: {
        background: "rgba(148, 163, 184, 0.15)",
        color: "#e2e8f0",
        border: "1px solid rgba(148, 163, 184, 0.25)",
    },
    btnDanger: {
        background: "rgba(239, 68, 68, 0.15)",
        color: "#fca5a5",
        border: "1px solid rgba(239, 68, 68, 0.3)",
    },
    btnWarning: {
        background: "rgba(245, 158, 11, 0.15)",
        color: "#fcd34d",
        border: "1px solid rgba(245, 158, 11, 0.3)",
    },
    errorBox: {
        marginTop: "1rem",
        padding: "0.75rem 1rem",
        borderRadius: "0.5rem",
        background: "rgba(239, 68, 68, 0.1)",
        border: "1px solid rgba(239, 68, 68, 0.3)",
        color: "#fca5a5",
        fontSize: "0.9rem",
    },
    successBox: {
        marginTop: "1rem",
        padding: "0.75rem 1rem",
        borderRadius: "0.5rem",
        background: "rgba(34, 197, 94, 0.1)",
        border: "1px solid rgba(34, 197, 94, 0.3)",
        color: "#86efac",
        fontSize: "0.9rem",
    },
    sessionInfo: {
        marginBottom: "1rem",
    },
    sessionRow: {
        display: "flex",
        justifyContent: "space-between",
        padding: "0.5rem 0",
        borderBottom: "1px solid rgba(148, 163, 184, 0.1)",
    },
    sessionLabel: {
        color: "#94a3b8",
        fontSize: "0.85rem",
    },
    sessionValue: {
        color: "#e2e8f0",
        fontSize: "0.85rem",
        fontWeight: 600,
    },
    code: {
        fontSize: "0.8rem",
        background: "rgba(15, 23, 42, 0.6)",
        padding: "0.15rem 0.5rem",
        borderRadius: "0.25rem",
        fontFamily: "monospace",
        color: "#60a5fa",
    },
    details: {
        margin: "1rem 0",
    },
    summary: {
        cursor: "pointer",
        color: "#60a5fa",
        fontSize: "0.85rem",
        fontWeight: 600,
        padding: "0.5rem 0",
    },
    tokenPre: {
        background: "rgba(15, 23, 42, 0.8)",
        padding: "1rem",
        borderRadius: "0.5rem",
        fontSize: "0.7rem",
        wordBreak: "break-all" as const,
        whiteSpace: "pre-wrap" as const,
        color: "#94a3b8",
        maxHeight: "120px",
        overflow: "auto",
        border: "1px solid rgba(148, 163, 184, 0.1)",
    },
    disabledCard: {
        background: "rgba(30, 41, 59, 0.4)",
        border: "1px dashed rgba(148, 163, 184, 0.2)",
        borderRadius: "1rem",
        padding: "3rem",
        textAlign: "center",
    },
    disabledText: {
        color: "#64748b",
        fontSize: "1rem",
    },
    apiGrid: {
        display: "grid",
        gap: "1.25rem",
    },
    apiCard: {
        background: "rgba(30, 41, 59, 0.8)",
        backdropFilter: "blur(12px)",
        border: "1px solid rgba(148, 163, 184, 0.15)",
        borderRadius: "1rem",
        padding: "1.5rem",
    },
    apiHeader: {
        display: "flex",
        alignItems: "center",
        gap: "0.75rem",
        marginBottom: "0.5rem",
    },
    methodBadge: {
        fontSize: "0.7rem",
        fontWeight: 700,
        padding: "0.2rem 0.6rem",
        borderRadius: "0.3rem",
        backgroundColor: "#3b82f6",
        color: "white",
        letterSpacing: "0.05em",
    },
    endpoint: {
        fontSize: "1rem",
        fontFamily: "monospace",
        color: "#e2e8f0",
        fontWeight: 600,
    },
    apiDesc: {
        color: "#94a3b8",
        fontSize: "0.85rem",
        margin: "0 0 1rem",
    },
    resultBox: {
        marginTop: "1rem",
        background: "rgba(15, 23, 42, 0.6)",
        borderRadius: "0.5rem",
        border: "1px solid rgba(148, 163, 184, 0.1)",
        overflow: "hidden",
    },
    resultHeader: {
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "0.6rem 1rem",
        borderBottom: "1px solid rgba(148, 163, 184, 0.1)",
    },
    statusBadge: {
        fontSize: "0.75rem",
        fontWeight: 700,
        padding: "0.2rem 0.6rem",
        borderRadius: "0.3rem",
        color: "white",
    },
    responseTime: {
        fontSize: "0.75rem",
        color: "#64748b",
    },
    resultPre: {
        padding: "1rem",
        margin: 0,
        fontSize: "0.8rem",
        color: "#a5f3fc",
        whiteSpace: "pre-wrap" as const,
        fontFamily: "monospace",
        maxHeight: "250px",
        overflow: "auto",
    },
    archFlow: {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "0.5rem",
        flexWrap: "wrap" as const,
        padding: "0.5rem 0",
    },
    archStep: {
        display: "flex",
        alignItems: "center",
        gap: "0.4rem",
        background: "rgba(15, 23, 42, 0.6)",
        padding: "0.5rem 0.75rem",
        borderRadius: "0.5rem",
        fontSize: "0.8rem",
        border: "1px solid rgba(148, 163, 184, 0.1)",
    },
    archIcon: {
        fontSize: "1rem",
    },
    archArrow: {
        color: "#64748b",
        fontWeight: 700,
        fontSize: "1.2rem",
    },
};
