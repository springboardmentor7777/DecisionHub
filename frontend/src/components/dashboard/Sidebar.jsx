import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
    LayoutDashboard, Vote, GitCompare, MessageSquare, ClipboardList,
    LogOut, X, ChevronRight, Users, Flag, ShieldCheck,
    BarChart3, FileWarning,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { communityApi } from "../../api/domain";
import { resolveModeratedCommunityIds } from "../../utils/moderation";

const COMMUNITY_MOD_ITEMS = [
    { icon: FileWarning, label: "Flagged Content", to: "/dashboard/moderator/flagged" },
    { icon: MessageSquare, label: "Mod Discussions", to: "/dashboard/moderator/discussions" },
    { icon: BarChart3, label: "Mod Analytics", to: "/dashboard/moderator/analytics" },
];

const NAV_BY_ROLE = {
    user: [
        { icon: LayoutDashboard, label: "Dashboard", to: "/dashboard" },
        { icon: ClipboardList, label: "All Boards", to: "/dashboard/boards" },
        { icon: Vote, label: "My Polls", to: "/dashboard/votes" },
        { icon: GitCompare, label: "Compare", to: "/dashboard/compare" },
        { icon: MessageSquare, label: "Discuss", to: "/dashboard/discuss" },
        { icon: Users, label: "Communities", to: "/dashboard/communities" },
    ],
    admin: [
        { icon: LayoutDashboard, label: "Overview", to: "/dashboard/admin" },
        { icon: Users, label: "Users", to: "/dashboard/admin/users" },
        { icon: BarChart3, label: "Analytics", to: "/dashboard/admin/analytics" },
        { icon: Flag, label: "Reports", to: "/dashboard/admin/reports" },
        { icon: MessageSquare, label: "Discuss", to: "/dashboard/discuss" },
        { icon: Users, label: "Communities", to: "/dashboard/communities" },
        { icon: FileWarning, label: "Moderated Disc.", to: "/dashboard/moderator/discussions" },
        { icon: ShieldCheck, label: "Audit Log", to: "/dashboard/admin/logs" },
    ],
    moderator: [
        { icon: LayoutDashboard, label: "Overview", to: "/dashboard/moderator" },
        { icon: FileWarning, label: "Flagged Content", to: "/dashboard/moderator/flagged" },
        { icon: MessageSquare, label: "Mod Discussions", to: "/dashboard/moderator/discussions" },
        { icon: BarChart3, label: "Analytics", to: "/dashboard/moderator/analytics" },
        { icon: ShieldCheck, label: "Decisions", to: "/dashboard/moderator/decisions" },
        { icon: MessageSquare, label: "Discuss", to: "/dashboard/discuss" },
        { icon: Users, label: "Communities", to: "/dashboard/communities" },
    ],
};

const ROLE_BADGE_STYLES = {
    admin: "bg-coral/25 text-white border-coral/50",
    moderator: "bg-sunset/25 text-white border-sunset/50",
    user: "bg-white/15 text-white border-white/25",
};

export default function Sidebar({ open, onClose }) {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [hasCommunityModScope, setHasCommunityModScope] = useState(false);

    const rawRole = String(
        user?.role ??
        (user?.role_id === 3 ? "admin" : user?.role_id === 2 ? "moderator" : "user")
    ).toLowerCase();
    const role = ["admin", "moderator", "user"].includes(rawRole) ? rawRole : "user";

    useEffect(() => {
        if (!user || role !== "user") {
            return;
        }
        let cancelled = false;
        resolveModeratedCommunityIds(user, communityApi)
            .then((ids) => {
                if (!cancelled) setHasCommunityModScope(ids.size > 0);
            })
            .catch(() => {
                if (!cancelled) setHasCommunityModScope(false);
            });
        return () => { cancelled = true; };
    }, [user, role]);

    const handleLogout = () => { logout(); navigate("/login"); };

    const navItems = NAV_BY_ROLE[role] ?? NAV_BY_ROLE.user;

    return (
        <>
            {open && (
                <div className="fixed inset-0 z-20 bg-plum/40 backdrop-blur-sm lg:hidden" onClick={onClose} />
            )}

            <aside className={`
                fixed inset-y-0 left-0 z-30 flex w-64 flex-col bg-plum text-ivory shadow-2xl
                transition-transform duration-300 ease-in-out
                ${open ? "translate-x-0" : "-translate-x-full"}
                lg:relative lg:translate-x-0 lg:shadow-none
            `}>
                {/* Brand */}
                <div className="flex items-center justify-between px-5 py-5 border-b border-white/10">
                    <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sunset to-orange shadow-lg shadow-sunset/30">
                            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                                <circle cx="8" cy="8" r="3" />
                                <circle cx="16.5" cy="9" r="2.5" />
                                <path d="M2.5 19c0-3.1 2.4-5.5 5.5-5.5s5.5 2.4 5.5 5.5v1h-11v-1Z" />
                                <path d="M14 14c.7-.5 1.6-.8 2.5-.8 2.8 0 5 2.1 5 4.8v1h-5.2c-.1-2-.9-3.7-2.3-5Z" />
                            </svg>
                        </span>
                        <span className="text-lg font-extrabold tracking-tight">
                            Decision<span className="text-coral">Hub</span>
                        </span>
                    </div>
                    <button onClick={onClose} className="lg:hidden text-ivory/50 hover:text-ivory">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Role Badge */}
                <div className="px-5 pt-3 pb-1">
                    <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                            ROLE_BADGE_STYLES[role] ?? ROLE_BADGE_STYLES.user
                        }`}
                    >
                        {role}
                    </span>
                </div>

                <nav className="mt-4 flex-1 space-y-0.5 px-3 overflow-y-auto">
                    <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-ivory/30">Menu</p>
                    {navItems.map(({ icon: Icon, label, to }) => (
                        <NavLink
                            key={to}
                            to={to}
                            end={to === "/dashboard" || to === "/dashboard/admin" || to === "/dashboard/moderator"}
                            onClick={onClose}
                            className={({ isActive }) =>
                                `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all
                                ${isActive
                                    ? "bg-gradient-to-r from-sunset/90 to-orange/80 text-white shadow-md shadow-sunset/20"
                                    : "text-ivory/70 hover:bg-white/8 hover:text-white"
                                }`
                            }
                        >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="flex-1">{label}</span>
                            <ChevronRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-50 transition-opacity" />
                        </NavLink>
                    ))}

                    {role === "user" && hasCommunityModScope && (
                        <div className="pt-4">
                            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-ivory/30">
                                Community Mod
                            </p>
                            {COMMUNITY_MOD_ITEMS.map(({ icon: Icon, label, to }) => (
                                <NavLink
                                    key={to}
                                    to={to}
                                    onClick={onClose}
                                    className={({ isActive }) =>
                                        `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all
                                        ${isActive
                                            ? "bg-gradient-to-r from-sunset/90 to-orange/80 text-white shadow-md shadow-sunset/20"
                                            : "text-ivory/70 hover:bg-white/8 hover:text-white"
                                        }`
                                    }
                                >
                                    <Icon className="h-4 w-4 shrink-0" />
                                    <span className="flex-1">{label}</span>
                                    <ChevronRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-50 transition-opacity" />
                                </NavLink>
                            ))}
                        </div>
                    )}
                </nav>

                <div className="p-4 border-t border-white/10">
                    <button
                        onClick={handleLogout}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ivory/60 transition hover:bg-white/8 hover:text-coral"
                    >
                        <LogOut className="h-4 w-4" />
                        Log Out
                    </button>
                </div>
            </aside>
        </>
    );
}