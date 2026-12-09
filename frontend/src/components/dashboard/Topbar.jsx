import { useState, useEffect, useCallback } from "react";
import { Menu, Bell, Check, RefreshCw } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { notificationApi } from "../../api/domain";

export default function Topbar({ onMenuClick }) {
    const { user } = useAuth();
    const [open, setOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const displayName = user?.name || user?.email || "User";
    const initials = displayName
        .split(" ")
        .filter(Boolean)
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

    const loadNotifications = useCallback(async () => {
        if (!sessionStorage.getItem("token")) return;
        setLoading(true);
        setError("");
        try {
            const { data } = await notificationApi.getMyNotifications();
            setNotifications(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to load notifications.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!sessionStorage.getItem("token")) return;
        let active = true;
        notificationApi.getMyNotifications()
            .then(({ data }) => {
                if (active) setNotifications(Array.isArray(data) ? data : []);
            })
            .catch((err) => {
                if (active) setError(err.response?.data?.message || "Failed to load notifications.");
            });
        return () => { active = false; };
    }, []);

    const handleMarkRead = async (notificationId) => {
        try {
            await notificationApi.markAsRead(notificationId);
            setNotifications((prev) =>
                prev.map((n) =>
                    n.notificationId === notificationId ? { ...n, isRead: true } : n
                )
            );
        } catch (err) {
            setError(err.response?.data?.message || "Could not mark notification as read.");
        }
    };

    const handleMarkAllRead = async () => {
        try {
            await notificationApi.markAllAsRead();
            setNotifications((prev) =>
                prev.map((n) => ({ ...n, isRead: true }))
            );
        } catch (err) {
            setError(err.response?.data?.message || "Could not mark all notifications as read.");
        }
    };

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    return (
        <header className="sticky top-0 z-10 flex h-16 items-center gap-4 border-b border-plum/8 bg-ivory/90 px-4 backdrop-blur-md sm:px-6">
            <button
                onClick={onMenuClick}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-plum/60 transition hover:bg-plum/8 hover:text-plum lg:hidden"
                aria-label="Open menu"
            >
                <Menu className="h-5 w-5" />
            </button>

            <div className="ml-auto flex items-center gap-3">
                <div className="relative">
                    <button
                        type="button"
                        onClick={() => {
                            const next = !open;
                            setOpen(next);
                            if (next) loadNotifications();
                        }}
                        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-plum/10 bg-white text-plum/70 shadow-sm transition hover:border-sunset/40 hover:text-sunset"
                        aria-label="Notifications"
                    >
                        <Bell className="h-4.5 w-4.5" />
                        {unreadCount > 0 && (
                            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-sunset px-1 text-[10px] font-bold text-white">
                                {unreadCount}
                            </span>
                        )}
                    </button>

                    {open && (
                        <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-plum/10 bg-white p-4 shadow-xl z-50">
                           <div className="mb-3 flex items-center justify-between gap-2">
                                <h3 className="text-sm font-bold text-plum">Notifications</h3>
                                <div className="flex items-center gap-1.5">
                                    {unreadCount > 0 && (
                                        <button
                                            type="button"
                                            onClick={handleMarkAllRead}
                                            className="rounded-lg px-2 py-1 text-[11px] font-semibold text-sunset transition hover:bg-sunset/10"
                                        >
                                            Mark all read
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={loadNotifications}
                                        disabled={loading}
                                        className="rounded-lg p-1 text-plum/40 hover:text-sunset disabled:opacity-50"
                                        aria-label="Refresh notifications"
                                    >
                                        <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                                    </button>
                                </div>
                            </div>

                            {error && (
                                <p className="mb-2 rounded-lg bg-burgundy/10 px-2.5 py-1.5 text-xs text-burgundy">
                                    {error}
                                </p>
                            )}

                            {loading && notifications.length === 0 ? (
                                <p className="py-6 text-center text-xs text-plum/40">Loading notifications…</p>
                            ) : notifications.length === 0 ? (
                                <p className="py-6 text-center text-xs text-plum/40">No notifications yet.</p>
                            ) : (
                                <div className="max-h-72 space-y-2 overflow-y-auto">
                                    {notifications.map((n) => (
                                        <div
                                            key={n.notificationId}
                                            className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 text-xs ${
                                                n.isRead
                                                    ? "border-plum/8 bg-white text-plum/50"
                                                    : "border-sunset/25 bg-sunset/5 text-plum"
                                            }`}
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className="leading-snug">{n.message}</p>
                                                <p className="mt-1 text-[10px] text-plum/40">
                                                    {n.createdAt ? new Date(n.createdAt).toLocaleString() : ""}
                                                </p>
                                            </div>
                                            {!n.isRead && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleMarkRead(n.notificationId)}
                                                    className="shrink-0 rounded-lg bg-white px-2 py-1 text-[10px] font-semibold text-sunset border border-sunset/20 hover:bg-sunset/10"
                                                    title="Mark as read"
                                                >
                                                    <Check className="h-3 w-3" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-2.5 rounded-xl border border-plum/10 bg-white px-3 py-1.5 shadow-sm">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-sunset to-orange text-xs font-bold text-white">
                        {initials}
                    </span>
                    <span className="hidden text-sm font-medium text-plum sm:block">{displayName.split(" ")[0]}</span>
                </div>
            </div>
        </header>
    );
}
