"use client";

import React, { useState, useEffect } from "react";
import {
    Users,
    Search,
    RefreshCcw,
    Shield,
    UserCheck,
    UserX,
    ChevronDown,
    Mail,
    Calendar,
    Zap,
    CheckCircle,
    AlertCircle,
    LogOut
} from "lucide-react";

type UserPlan = 'free' | 'paid' | 'pro' | 'exclusive' | 'none' | 'enterprise';
type UserStatus = 'active' | 'suspended';

interface User {
    id: string;
    email: string;
    status: UserStatus;
    plan: UserPlan;
    is_paid: boolean;
    is_active: boolean;
    max_devices: number;
    active_sessions?: number;
    created_at: string;
    updated_at: string;
}

export default function AdminDashboard() {
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [updatingId, setUpdatingId] = useState<string | null>(null);
    const [message, setMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null);

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const response = await fetch("/api/admin/users");
            const data = await response.json();
            if (response.ok) {
                setUsers(data);
            } else {
                throw new Error(data.error || "Failed to fetch users");
            }
        } catch (error) {
            console.error("Error fetching users:", error);
            showNotification("Could not load users", "error");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUsers();
    }, []);

    const showNotification = (text: string, type: 'success' | 'error') => {
        setMessage({ text, type });
        setTimeout(() => setMessage(null), 3000);
    };

    const updateUser = async (userId: string, updates: Partial<User>) => {
        setUpdatingId(userId);
        try {
            const response = await fetch("/api/admin/users", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ userId, updates }),
            });

            const data = await response.json();
            if (response.ok) {
                setUsers(users.map(u => u.id === userId ? { ...u, ...updates } : u));
                showNotification("User updated successfully", "success");
            } else {
                throw new Error(data.error || "Update failed");
            }
        } catch (error) {
            console.error("Update error:", error);
            showNotification("Update failed", "error");
        } finally {
            setUpdatingId(null);
        }
    };

    const forceLogout = async (userId: string) => {
        if (!confirm("Are you sure you want to force logout all devices for this user?")) return;
        setUpdatingId(userId);
        try {
            const response = await fetch("/api/admin/users", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ userId, action: "force_logout" }),
            });

            if (response.ok) {
                showNotification("All sessions invalidated", "success");
            } else {
                const data = await response.json();
                throw new Error(data.error || "Logout failed");
            }
        } catch (error) {
            console.error("Logout error:", error);
            showNotification("Force logout failed", "error");
        } finally {
            setUpdatingId(null);
        }
    };

    const filteredUsers = users.filter(user =>
        user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.id.includes(searchQuery)
    );

    const plans: UserPlan[] = ['free', 'paid', 'pro', 'exclusive'];
    const statuses: UserStatus[] = ['active', 'suspended'];

    const getPlanColor = (plan: UserPlan) => {
        switch (plan) {
            case 'exclusive': return '#a855f7'; // Purple
            case 'pro': return '#3b82f6';      // Blue
            case 'paid': return '#10b981';     // Green
            default: return '#64748b';         // Slate
        }
    };

    if (loading && users.length === 0) {
        return (
            <div style={styles.loadingContainer}>
                <RefreshCcw className="animate-spin" size={32} color="#3b82f6" />
                <p style={{ marginTop: '1rem', color: '#94a3b8' }}>Loading users...</p>
            </div>
        );
    }

    return (
        <div style={styles.container}>
            {/* Header */}
            <div style={styles.header}>
                <div style={styles.headerTitle}>
                    <div style={styles.iconContainer}>
                        <Shield size={24} color="#3b82f6" />
                    </div>
                    <div>
                        <h1 style={styles.title}>Admin Control Panel</h1>
                        <p style={styles.subtitle}>Manage users, subscriptions, and access levels</p>
                    </div>
                </div>
                <button onClick={fetchUsers} style={styles.refreshButton} disabled={loading}>
                    <RefreshCcw size={18} className={loading ? "animate-spin" : ""} />
                    Refresh
                </button>
            </div>

            {/* Stats Quick View (Mock for design) */}
            <div style={styles.statsRow}>
                <StatCard icon={<Users size={20} />} label="Total Users" value={users.length} color="#3b82f6" />
                <StatCard icon={<Zap size={20} />} label="Paid Status" value={users.filter(u => u.is_paid).length} color="#10b981" />
                <StatCard icon={<Shield size={20} />} label="Active Status" value={users.filter(u => u.is_active).length} color="#a855f7" />
            </div>

            {/* Main Content Card */}
            <div style={styles.card}>
                <div style={styles.cardHeader}>
                    <div style={styles.searchContainer}>
                        <Search size={18} color="#94a3b8" />
                        <input
                            type="text"
                            placeholder="Search by email or ID..."
                            style={styles.searchInput}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                <div style={styles.tableWrapper}>
                    <table style={styles.table}>
                        <thead>
                            <tr style={styles.tableHeaderRow}>
                                <th style={styles.tableHeader}>USER</th>
                                <th style={styles.tableHeader}>STATUS</th>
                                <th style={styles.tableHeader}>PAID</th>
                                <th style={styles.tableHeader}>PLAN</th>
                                <th style={styles.tableHeader}>DEVICES</th>
                                <th style={styles.tableHeader}>JOINED</th>
                                <th style={styles.tableHeader}>ACTIONS</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredUsers.length > 0 ? filteredUsers.map(user => (
                                <tr key={user.id} style={styles.tableRow}>
                                    <td style={styles.tableCell}>
                                        <div style={styles.userInfo}>
                                            <div style={styles.avatar}>
                                                {user.email.charAt(0).toUpperCase()}
                                            </div>
                                            <div style={styles.userText}>
                                                <div style={styles.userEmail}>{user.email}</div>
                                                <div style={styles.userId}>{user.id}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td style={styles.tableCell}>
                                        <button
                                            onClick={() => updateUser(user.id, { is_active: !user.is_active })}
                                            style={{
                                                ...styles.paidBadge,
                                                borderColor: user.is_active ? '#10b981' : '#64748b',
                                                color: user.is_active ? '#10b981' : '#64748b',
                                                backgroundColor: user.is_active ? 'rgba(16, 185, 129, 0.05)' : 'rgba(100, 116, 139, 0.05)',
                                            }}
                                            title={user.is_active ? "Deactivate User" : "Activate User"}
                                        >
                                            {user.is_active ? 'ACTIVE' : 'INACTIVE'}
                                        </button>
                                    </td>
                                    <td style={styles.tableCell}>
                                        <button
                                            onClick={() => updateUser(user.id, { is_paid: !user.is_paid })}
                                            style={{
                                                ...styles.paidBadge,
                                                borderColor: user.is_paid ? '#3b82f6' : '#64748b',
                                                color: user.is_paid ? '#3b82f6' : '#64748b',
                                                backgroundColor: user.is_paid ? 'rgba(59, 130, 246, 0.05)' : 'rgba(100, 116, 139, 0.05)',
                                            }}
                                            title={user.is_paid ? "Set as Free" : "Set as Paid"}
                                        >
                                            {user.is_paid ? 'PAID' : 'FREE'}
                                        </button>
                                    </td>
                                    <td style={styles.tableCell}>
                                        <select
                                            value={user.plan}
                                            onChange={(e) => updateUser(user.id, { plan: e.target.value as UserPlan })}
                                            disabled={updatingId === user.id}
                                            style={{
                                                ...styles.select,
                                                borderColor: getPlanColor(user.plan),
                                                color: getPlanColor(user.plan),
                                            }}
                                        >
                                            {plans.map(p => <option key={p} value={p}>{p.toUpperCase()}</option>)}
                                            {(user.plan === 'none' || user.plan === 'enterprise') && (
                                                <option value={user.plan}>{user.plan.toUpperCase()} (OLD)</option>
                                            )}
                                        </select>
                                    </td>
                                    <td style={styles.tableCell}>
                                        <div style={styles.deviceInfo}>
                                            <span style={{ color: '#94a3b8', marginRight: '8px' }}>
                                                {user.active_sessions || 0} /
                                            </span>
                                            <input
                                                type="number"
                                                min="1"
                                                max="10"
                                                value={user.max_devices}
                                                onChange={(e) => updateUser(user.id, { max_devices: parseInt(e.target.value) })}
                                                style={styles.deviceInput}
                                                title="Change Max Devices"
                                            />
                                        </div>
                                    </td>
                                    <td style={styles.tableCell}>
                                        <div style={styles.dateInfo}>
                                            <Calendar size={14} color="#94a3b8" />
                                            <span>{new Date(user.created_at).toLocaleDateString()}</span>
                                        </div>
                                    </td>
                                    <td style={styles.tableCell}>
                                        <div style={styles.actionButtons}>
                                            <button
                                                onClick={() => forceLogout(user.id)}
                                                disabled={updatingId === user.id}
                                                style={{
                                                    ...styles.actionButton,
                                                    backgroundColor: 'rgba(249, 115, 22, 0.1)',
                                                    color: '#f97316',
                                                }}
                                                title="Force Logout All"
                                            >
                                                <LogOut size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={6} style={styles.emptyCell}>
                                        No users found matching your search.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Toast Notification */}
            {message && (
                <div style={{
                    ...styles.toast,
                    backgroundColor: message.type === 'success' ? '#10b981' : '#ef4444',
                }}>
                    {message.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
                    {message.text}
                </div>
            )}

            <style jsx global>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin {
          animation: spin 1s linear infinite;
        }
      `}</style>
        </div>
    );
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode, label: string, value: number, color: string }) {
    return (
        <div style={styles.statCard}>
            <div style={{ ...styles.statIcon, backgroundColor: `${color}15`, color }}>
                {icon}
            </div>
            <div>
                <div style={styles.statLabel}>{label}</div>
                <div style={styles.statValue}>{value}</div>
            </div>
        </div>
    );
}

const styles: Record<string, React.CSSProperties> = {
    container: {
        minHeight: '100vh',
        backgroundColor: '#020617',
        color: '#f8fafc',
        padding: '2rem',
        fontFamily: 'system-ui, -apple-system, sans-serif',
    },
    loadingContainer: {
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#020617',
    },
    header: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '2rem',
    },
    headerTitle: {
        display: 'flex',
        gap: '1rem',
        alignItems: 'center',
    },
    iconContainer: {
        width: '48px',
        height: '48px',
        borderRadius: '12px',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontSize: '1.5rem',
        fontWeight: '700',
        margin: 0,
    },
    subtitle: {
        fontSize: '0.875rem',
        color: '#94a3b8',
        margin: 0,
    },
    refreshButton: {
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        backgroundColor: '#1e293b',
        border: '1px solid #334155',
        color: '#f8fafc',
        padding: '0.6rem 1rem',
        borderRadius: '8px',
        cursor: 'pointer',
        fontSize: '0.875rem',
        fontWeight: '500',
        transition: 'all 0.2s',
    },
    statsRow: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '1.5rem',
        marginBottom: '2rem',
    },
    statCard: {
        backgroundColor: '#0f172a',
        border: '1px solid #1e293b',
        borderRadius: '16px',
        padding: '1.25rem',
        display: 'flex',
        alignItems: 'center',
        gap: '1rem',
    },
    statIcon: {
        width: '40px',
        height: '40px',
        borderRadius: '10px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    statLabel: {
        fontSize: '0.75rem',
        color: '#94a3b8',
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
    },
    statValue: {
        fontSize: '1.25rem',
        fontWeight: '700',
    },
    card: {
        backgroundColor: '#0f172a',
        border: '1px solid #1e293b',
        borderRadius: '16px',
        overflow: 'hidden',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    },
    cardHeader: {
        padding: '1.25rem',
        borderBottom: '1px solid #1e293b',
    },
    searchContainer: {
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        backgroundColor: '#020617',
        border: '1px solid #334155',
        borderRadius: '8px',
        padding: '0 1rem',
        maxWidth: '400px',
    },
    searchInput: {
        backgroundColor: 'transparent',
        border: 'none',
        color: '#f8fafc',
        padding: '0.75rem 0',
        fontSize: '0.875rem',
        outline: 'none',
        flex: 1,
    },
    tableWrapper: {
        overflowX: 'auto',
    },
    table: {
        width: '100%',
        borderCollapse: 'collapse',
        textAlign: 'left',
    },
    tableHeaderRow: {
        backgroundColor: 'rgba(2, 6, 23, 0.5)',
    },
    tableHeader: {
        padding: '1rem 1.25rem',
        fontSize: '0.75rem',
        fontWeight: '600',
        color: '#94a3b8',
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
    },
    tableRow: {
        borderBottom: '1px solid #1e293b',
        transition: 'background-color 0.1s',
    },
    tableCell: {
        padding: '1.25rem',
        fontSize: '0.875rem',
    },
    userInfo: {
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
    },
    avatar: {
        width: '36px',
        height: '36px',
        borderRadius: '10px',
        backgroundColor: '#3b82f6',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: '700',
        fontSize: '0.875rem',
    },
    userText: {
        display: 'flex',
        flexDirection: 'column',
    },
    userEmail: {
        fontWeight: '500',
        color: '#f8fafc',
    },
    userId: {
        fontSize: '0.75rem',
        color: '#64748b',
    },
    paidBadge: {
        padding: '0.25rem 0.6rem',
        borderRadius: '6px',
        fontSize: '0.7rem',
        fontWeight: '700',
        letterSpacing: '0.05em',
        border: '1px solid',
        cursor: 'pointer',
        backgroundColor: 'transparent',
        transition: 'all 0.2s',
    },
    select: {
        backgroundColor: 'rgba(2, 6, 23, 0.5)',
        border: '1px solid #334155',
        borderRadius: '6px',
        color: '#f8fafc',
        padding: '0.4rem 0.6rem',
        fontSize: '0.75rem',
        fontWeight: '600',
        outline: 'none',
        cursor: 'pointer',
    },
    statusBadge: {
        padding: '0.25rem 0.6rem',
        borderRadius: '9999px',
        fontSize: '0.7rem',
        fontWeight: '700',
        letterSpacing: '0.05em',
    },
    dateInfo: {
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        color: '#94a3b8',
        fontSize: '0.75rem',
    },
    actionButtons: {
        display: 'flex',
        gap: '0.5rem',
    },
    actionButton: {
        width: '32px',
        height: '32px',
        borderRadius: '6px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        border: 'none',
        transition: 'transform 0.1s',
    },
    emptyCell: {
        padding: '3rem',
        textAlign: 'center',
        color: '#64748b',
        fontSize: '0.875rem',
    },
    deviceInput: {
        width: '40px',
        backgroundColor: '#020617',
        border: '1px solid #334155',
        borderRadius: '4px',
        color: '#f8fafc',
        padding: '2px 4px',
        fontSize: '0.75rem',
        textAlign: 'center',
    },
    deviceInfo: {
        display: 'flex',
        alignItems: 'center',
    },
    toast: {
        position: 'fixed',
        bottom: '2rem',
        right: '2rem',
        padding: '1rem 1.5rem',
        borderRadius: '12px',
        color: 'white',
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        fontWeight: '600',
        boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)',
        zIndex: 1000,
    },
};
