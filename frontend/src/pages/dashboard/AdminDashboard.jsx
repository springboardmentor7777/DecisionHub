import { useState, useEffect } from "react";
import {
    Users, Flag, ShieldCheck, TrendingUp,
    AlertTriangle, Clock, CheckCircle2, MessageSquare, Vote, Layers, ShieldAlert,
} from "lucide-react";
import { Bar, Line, Doughnut } from "react-chartjs-2";
import {
    Chart as ChartJS, CategoryScale, LinearScale, BarElement,
    PointElement, LineElement, ArcElement, Filler, Tooltip, Legend,
} from "chart.js";
import { useAuth } from "../../context/AuthContext";
import api from "../../api/axios.js";
import { analyticsApi, reportApi } from "../../api/domain";
import {
    AnalyticsDateFilter,
    AnalyticsStatCard,
    DiscussionAnalyticsSection,
} from "../../components/dashboard/AnalyticsWidgets.jsx";
import ReportActionBar from "../../components/moderation/ReportActionBar.jsx";
import {
    REPORT_STATUS_BADGES,
    REPORT_TYPE_BADGES,
} from "../../utils/moderation";

const TREND_LINE_OPTS = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: {
            display: true,
            position: "bottom",
            labels: { color: "#3b0d45", font: { size: 11 }, boxWidth: 10, padding: 12 },
        },
    },
    scales: {
        x: { grid: { display: false }, ticks: { color: "#3b0d4580", font: { size: 11 }, maxTicksLimit: 8 } },
        y: { beginAtZero: true, grid: { color: "#3b0d4508" }, ticks: { color: "#3b0d4580", font: { size: 11 }, precision: 0 } },
    },
};

ChartJS.register(
    CategoryScale, LinearScale, BarElement,
    PointElement, LineElement, ArcElement, Filler, Tooltip, Legend
);

const CHART_OPTS = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
        x: { grid: { display: false }, ticks: { color: "#3b0d4580", font: { size: 11 } } },
        y: { grid: { color: "#3b0d4508" }, ticks: { color: "#3b0d4580", font: { size: 11 }, stepSize: 1 } },
    },
};

const ROLE_BADGE = {
    USER:      "bg-sunset/10 text-sunset",
    ADMIN:     "bg-burgundy/10 text-burgundy",
    MODERATOR: "bg-orange/10 text-orange",
};

function StatCard({ icon: Icon, label, value, color }) {
    return (
        <div className="relative overflow-hidden rounded-2xl bg-white p-5 shadow-sm border border-plum/6 hover:shadow-md transition-shadow">
            <div className={`absolute -right-4 -top-4 h-20 w-20 rounded-full bg-gradient-to-br ${color} opacity-10`} />
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${color} shadow-md`}>
                <Icon className="h-5 w-5 text-white" />
            </div>
            <p className="mt-4 text-2xl font-extrabold text-plum">{value ?? "—"}</p>
            <p className="text-sm font-medium text-plum/70">{label}</p>
        </div>
    );
}

function useUsers() {
    const [users, setUsers]     = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError]     = useState("");
    useEffect(() => {
        api.get("/api/admin/users")
            .then(({ data }) => setUsers(Array.isArray(data) ? data : []))
            .catch(() => setError("Could not load users from server."))
            .finally(() => setLoading(false));
    }, []);
    return { users, loading, error };
}

function Overview({ users, loading, error }) {
    const { user } = useAuth();
    const hour = new Date().getHours();
    const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

    const admins  = users.filter((u) => u.role === "ADMIN").length;
    const mods    = users.filter((u) => u.role === "MODERATOR").length;
    const members = users.filter((u) => u.role === "USER").length;

    return (
        <div className="space-y-8 pb-10">
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-burgundy via-plum to-burgundy p-6 text-white shadow-lg sm:p-8">
                <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-sunset/20 blur-3xl" />
                <div className="relative z-10">
                    <p className="text-sm font-medium text-ivory/70">{greeting} 👋</p>
                    <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                        Admin Panel, <span className="text-coral">{(user?.name || "Admin").split(" ")[0]}!</span>
                    </h1>
                    <p className="mt-2 text-sm text-ivory/70">Manage users, monitor platform activity and review reports.</p>
                </div>
            </div>

            {error && (
                <div className="flex items-center gap-2 rounded-xl border border-burgundy/20 bg-burgundy/5 px-4 py-3 text-sm text-burgundy">
                    <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
                </div>
            )}

            <div>
                <h2 className="mb-4 text-base font-bold text-plum">Platform Overview</h2>
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <StatCard icon={Users}       label="Total Users" value={loading ? "…" : users.length} color="from-sunset to-orange" />
                    <StatCard icon={ShieldCheck} label="Admins"      value={loading ? "…" : admins}       color="from-burgundy to-plum" />
                    <StatCard icon={Flag}        label="Moderators"  value={loading ? "…" : mods}         color="from-orange to-coral" />
                    <StatCard icon={TrendingUp}  label="Members"     value={loading ? "…" : members}      color="from-coral to-sunset" />
                </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-plum/8 bg-white p-5 shadow-sm sm:col-span-1">
                    <p className="mb-3 text-xs font-bold uppercase tracking-widest text-plum/40">Users by Role</p>
                    <div className="h-44">
                        <Doughnut
                            data={{
                                labels: ["Members", "Moderators", "Admins"],
                                datasets: [{ data: [members, mods, admins], backgroundColor: ["#ff4f81", "#ff8c42", "#7a1f3d"], borderWidth: 0 }],
                            }}
                            options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: true, position: "bottom", labels: { font: { size: 11 }, color: "#3b0d45", boxWidth: 10, padding: 8 } } } }}
                        />
                    </div>
                </div>
                <div className="rounded-2xl border border-plum/8 bg-white p-5 shadow-sm sm:col-span-2">
                    <p className="mb-3 text-xs font-bold uppercase tracking-widest text-plum/40">Recent Members</p>
                    <div className="space-y-2">
                        {users.slice(0, 5).map((u) => (
                            <div key={u.userId ?? u.id} className="flex items-center justify-between rounded-xl border border-plum/6 px-4 py-2.5">
                                <div>
                                    <p className="text-sm font-semibold text-plum">{u.fullName ?? u.name}</p>
                                    <p className="text-xs text-plum/40">{u.email}</p>
                                </div>
                                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${ROLE_BADGE[u.role] ?? "bg-plum/10 text-plum"}`}>{u.role}</span>
                            </div>
                        ))}
                        {users.length === 0 && <p className="py-8 text-center text-sm text-plum/30">No users yet.</p>}
                    </div>
                </div>
            </div>
        </div>
    );
}

function UsersPage({ users, loading, error }) {
    const [search, setSearch] = useState("");
    const [roleFilter, setRoleFilter] = useState("ALL");

    const filtered = users.filter((u) => {
        const matchRole = roleFilter === "ALL" || u.role === roleFilter;
        const matchSearch = (u.fullName ?? u.name ?? "").toLowerCase().includes(search.toLowerCase())
            || u.email.toLowerCase().includes(search.toLowerCase());
        return matchRole && matchSearch;
    });

    return (
        <div className="space-y-6 pb-10">
            <div>
                <h1 className="text-2xl font-extrabold text-plum">Users</h1>
                <p className="mt-1 text-sm text-plum/50">All registered users on the platform.</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
                <input
                    type="search"
                    placeholder="Search by name or email…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="flex-1 min-w-[200px] rounded-xl border border-plum/10 bg-white px-4 py-2.5 text-sm text-plum placeholder:text-plum/30 outline-none focus:border-sunset focus:ring-2 focus:ring-sunset/20"
                />
                {["ALL", "USER", "ADMIN", "MODERATOR"].map((r) => (
                    <button
                        key={r}
                        onClick={() => setRoleFilter(r)}
                        className={`rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wide transition
                            ${roleFilter === r ? "bg-plum text-white" : "bg-white border border-plum/10 text-plum/60 hover:border-plum/30"}`}
                    >
                        {r}
                    </button>
                ))}
            </div>

            <div className="rounded-2xl border border-plum/8 bg-white shadow-sm overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-16 text-sm text-plum/40">Loading users…</div>
                ) : error ? (
                    <div className="flex items-center justify-center gap-2 py-16 text-sm text-burgundy">
                        <AlertTriangle className="h-4 w-4" /> {error}
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="flex items-center justify-center py-16 text-sm text-plum/40">No users found.</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-plum/8 bg-plum/3">
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">#</th>
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Name</th>
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Email</th>
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Role</th>
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Joined</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-plum/5">
                                {filtered.map((u, i) => (
                                    <tr key={u.userId ?? u.id} className="hover:bg-plum/2 transition-colors">
                                        <td className="px-5 py-3.5 text-plum/30 text-xs">{i + 1}</td>
                                        <td className="px-5 py-3.5 font-medium text-plum">{u.fullName ?? u.name}</td>
                                        <td className="px-5 py-3.5 text-plum/60">{u.email}</td>
                                        <td className="px-5 py-3.5">
                                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${ROLE_BADGE[u.role] ?? "bg-plum/10 text-plum"}`}>
                                                {u.role}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3.5 text-xs text-plum/40">
                                            <span className="flex items-center gap-1">
                                                <Clock className="h-3 w-3" />
                                                {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}

function AnalyticsPage() {
    const { user } = useAuth();
    const isAdmin = String(user?.role || "").toLowerCase() === "admin";

    const [filter, setFilter] = useState({ days: 30, startDate: "", endDate: "" });
    const [analytics, setAnalytics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [forbidden, setForbidden] = useState(false);

    const [communityPage, setCommunityPage] = useState(0);
    const [communitiesData, setCommunitiesData] = useState({ content: [], totalPages: 0, totalElements: 0, number: 0 });
    const [communitiesLoading, setCommunitiesLoading] = useState(true);
    const [communitiesError, setCommunitiesError] = useState("");

    useEffect(() => {
        if (!isAdmin) return undefined;
        let cancelled = false;

        async function loadPlatformAnalytics() {
            setLoading(true);
            setError("");
            setForbidden(false);
            try {
                const params = filter.startDate && filter.endDate
                    ? { startDate: filter.startDate, endDate: filter.endDate }
                    : { days: filter.days || 30 };
                const { data } = await analyticsApi.getPlatformAnalytics(params);
                if (!cancelled) setAnalytics(data);
            } catch (err) {
                if (cancelled) return;
                if (err.response?.status === 403) {
                    setForbidden(true);
                } else {
                    setError(err.response?.data?.message || "Could not load platform analytics.");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        loadPlatformAnalytics();
        return () => { cancelled = true; };
    }, [isAdmin, filter]);

    useEffect(() => {
        if (!isAdmin) return undefined;
        let cancelled = false;

        async function loadCommunityBreakdown() {
            setCommunitiesLoading(true);
            setCommunitiesError("");
            try {
                const { data } = await analyticsApi.getPlatformCommunities({ page: communityPage, size: 10 });
                if (!cancelled) {
                    setCommunitiesData({
                        content: Array.isArray(data?.content) ? data.content : [],
                        totalPages: data?.totalPages ?? 0,
                        totalElements: data?.totalElements ?? 0,
                        number: data?.number ?? communityPage,
                    });
                }
            } catch (err) {
                if (!cancelled && err.response?.status !== 403) {
                    setCommunitiesError(err.response?.data?.message || "Could not load community metrics.");
                }
            } finally {
                if (!cancelled) setCommunitiesLoading(false);
            }
        }

        loadCommunityBreakdown();
        return () => { cancelled = true; };
    }, [isAdmin, communityPage]);

    if (!isAdmin || forbidden) {
        return (
            <div className="flex items-center gap-3 rounded-2xl border border-burgundy/20 bg-burgundy/5 p-6 text-sm text-burgundy">
                <ShieldAlert className="h-5 w-5 shrink-0" />
                <span>Access denied: platform-wide analytics are restricted to administrators.</span>
            </div>
        );
    }

    const usersByRole = analytics?.usersByRole || {};
    const roleLabels = Object.keys(usersByRole);
    const barData = {
        labels: roleLabels.length > 0 ? roleLabels : ["USER", "MODERATOR", "ADMIN"],
        datasets: [{
            label: "Users",
            data: roleLabels.length > 0 ? roleLabels.map((k) => usersByRole[k] ?? 0) : [0, 0, 0],
            backgroundColor: ["#ff4f81", "#ff8c42", "#7a1f3d"],
            borderRadius: 8,
            borderSkipped: false,
        }],
    };

    const regTrends = analytics?.userRegistrationTrends || [];
    const regLineData = {
        labels: regTrends.map((p) => p.date),
        datasets: [{
            label: "Registrations",
            data: regTrends.map((p) => p.count ?? 0),
            borderColor: "#ff4f81",
            backgroundColor: "rgba(255,79,129,0.08)",
            borderWidth: 2,
            pointRadius: regTrends.length <= 15 ? 3 : 0,
            tension: 0.35,
            fill: true,
        }],
    };

    const engTrends = analytics?.engagementTrends || [];
    const engagementLineData = {
        labels: engTrends.map((p) => p.date),
        datasets: [
            { label: "Votes", data: engTrends.map((p) => p.votes ?? 0), borderColor: "#ff4f81", backgroundColor: "rgba(255,79,129,0.08)", borderWidth: 2, tension: 0.35, fill: true },
            { label: "Decisions", data: engTrends.map((p) => p.decisions ?? 0), borderColor: "#ff8c42", borderWidth: 2, tension: 0.35 },
            { label: "Discussions", data: engTrends.map((p) => p.discussions ?? 0), borderColor: "#7a1f3d", borderWidth: 2, tension: 0.35 },
            { label: "Comments", data: engTrends.map((p) => p.comments ?? 0), borderColor: "#3b0d45", borderWidth: 2, tension: 0.35 },
        ],
    };

    const isPlatformEmpty = analytics && (analytics.totalUsers ?? 0) === 0 && (analytics.totalCommunities ?? 0) === 0;

    return (
        <div className="space-y-6 pb-10">
            <div>
                <h1 className="text-2xl font-extrabold text-plum">Platform Analytics</h1>
                <p className="mt-1 text-sm text-plum/50">
                    Real-time platform usage, user registrations, and cross-community engagement.
                </p>
            </div>

            <AnalyticsDateFilter filter={filter} onChange={setFilter} />

            {loading ? (
                <div className="rounded-2xl border border-plum/8 bg-white p-12 text-center text-sm text-plum/45 shadow-sm">
                    Loading platform analytics…
                </div>
            ) : error ? (
                <div className="flex items-center gap-2 rounded-2xl border border-burgundy/20 bg-burgundy/5 p-5 text-sm text-burgundy">
                    <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
                </div>
            ) : isPlatformEmpty ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-plum/15 bg-white py-16 text-center shadow-sm">
                    <TrendingUp className="h-9 w-9 text-plum/20" />
                    <p className="text-sm font-semibold text-plum/50">No platform analytics recorded yet</p>
                    <p className="text-xs text-plum/35">Metrics will appear automatically as users register and participate.</p>
                </div>
            ) : analytics ? (
                <>
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <AnalyticsStatCard
                            icon={Users}
                            label="Total Users"
                            value={analytics.totalUsers ?? 0}
                            subtitle={`${analytics.inRangeRegistrations ?? 0} registered in range`}
                            color="from-sunset to-orange"
                        />
                        <AnalyticsStatCard
                            icon={TrendingUp}
                            label="Active Users"
                            value={analytics.activeUsers ?? 0}
                            subtitle={`${analytics.startDate} to ${analytics.endDate}`}
                            color="from-coral to-sunset"
                        />
                        <AnalyticsStatCard
                            icon={Layers}
                            label="Communities"
                            value={analytics.totalCommunities ?? 0}
                            subtitle={`${analytics.totalDecisions ?? 0} decisions (${analytics.openDecisions ?? 0} open)`}
                            color="from-orange to-coral"
                        />
                        <AnalyticsStatCard
                            icon={Vote}
                            label="Votes Cast"
                            value={analytics.totalVotes ?? 0}
                            subtitle={`${analytics.inRangeVotes ?? 0} in range · ${analytics.pendingReports ?? 0} pending reports`}
                            color="from-burgundy to-plum"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <AnalyticsStatCard
                            icon={ShieldCheck}
                            label="Decisions"
                            value={analytics.totalDecisions ?? 0}
                            subtitle={`${analytics.inRangeDecisions ?? 0} created in range`}
                            color="from-sunset to-orange"
                        />
                        <AnalyticsStatCard
                            icon={MessageSquare}
                            label="Discussions"
                            value={analytics.totalDiscussions ?? 0}
                            subtitle={`${analytics.inRangeDiscussions ?? 0} started in range`}
                            color="from-orange to-coral"
                        />
                        <AnalyticsStatCard
                            icon={CheckCircle2}
                            label="Total Comments"
                            value={analytics.totalComments ?? 0}
                            subtitle={`${analytics.inRangeComments ?? 0} posted in range`}
                            color="from-coral to-sunset"
                        />
                        <AnalyticsStatCard
                            icon={Flag}
                            label="Pending Reports"
                            value={analytics.pendingReports ?? 0}
                            subtitle="Awaiting moderation review"
                            color="from-burgundy to-plum"
                        />
                    </div>

                    <div className="grid gap-4 lg:grid-cols-2">
                        <div className="rounded-2xl border border-plum/8 bg-white p-5 shadow-sm">
                            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-plum/40">
                                User Registration Trends ({analytics.startDate} to {analytics.endDate})
                            </p>
                            <div className="h-56">
                                <Line data={regLineData} options={TREND_LINE_OPTS} />
                            </div>
                        </div>
                        <div className="rounded-2xl border border-plum/8 bg-white p-5 shadow-sm">
                            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-plum/40">
                                Platform Engagement Trends
                            </p>
                            <div className="h-56">
                                <Line data={engagementLineData} options={TREND_LINE_OPTS} />
                            </div>
                        </div>
                    </div>

                    <div className="grid gap-4 lg:grid-cols-3">
                        <div className="rounded-2xl border border-plum/8 bg-white p-5 shadow-sm">
                            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-plum/40">Users by Role</p>
                            <div className="h-52">
                                <Bar data={barData} options={CHART_OPTS} />
                            </div>
                        </div>
                        <div className="lg:col-span-2">
                            <DiscussionAnalyticsSection
                                data={analytics.discussionAnalytics}
                                loading={false}
                                error=""
                                forbidden={false}
                                title="Platform Discussion Breakdown"
                            />
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-plum/8 bg-white shadow-sm">
                        <div className="flex items-center justify-between border-b border-plum/8 px-5 py-4">
                            <div>
                                <h3 className="text-sm font-bold text-plum">Community Engagement Breakdown</h3>
                                <p className="text-xs text-plum/45">{communitiesData.totalElements} communities total</p>
                            </div>
                        </div>
                        {communitiesLoading ? (
                            <div className="py-12 text-center text-sm text-plum/40">Loading community metrics…</div>
                        ) : communitiesError ? (
                            <div className="flex items-center justify-center gap-2 py-12 text-sm text-burgundy">
                                <AlertTriangle className="h-4 w-4" /> {communitiesError}
                            </div>
                        ) : communitiesData.content.length === 0 ? (
                            <div className="py-12 text-center text-sm text-plum/40">No communities created yet.</div>
                        ) : (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="border-b border-plum/8 bg-plum/3">
                                                <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Community</th>
                                                <th className="px-5 py-3 text-right text-xs font-bold uppercase tracking-widest text-plum/40">Members</th>
                                                <th className="px-5 py-3 text-right text-xs font-bold uppercase tracking-widest text-plum/40">Pending</th>
                                                <th className="px-5 py-3 text-right text-xs font-bold uppercase tracking-widest text-plum/40">Decisions</th>
                                                <th className="px-5 py-3 text-right text-xs font-bold uppercase tracking-widest text-plum/40">Discussions</th>
                                                <th className="px-5 py-3 text-right text-xs font-bold uppercase tracking-widest text-plum/40">Votes</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-plum/5">
                                            {communitiesData.content.map((c) => (
                                                <tr key={c.communityId} className="hover:bg-plum/2">
                                                    <td className="px-5 py-3 font-semibold text-plum">{c.communityName}</td>
                                                    <td className="px-5 py-3 text-right text-plum/70">{c.memberCount ?? 0}</td>
                                                    <td className="px-5 py-3 text-right text-orange font-semibold">{c.pendingJoinRequests ?? 0}</td>
                                                    <td className="px-5 py-3 text-right text-plum/70">{c.decisionCount ?? 0}</td>
                                                    <td className="px-5 py-3 text-right text-plum/70">{c.discussionCount ?? 0}</td>
                                                    <td className="px-5 py-3 text-right font-bold text-sunset">{c.voteCount ?? 0}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                {communitiesData.totalPages > 1 && (
                                    <div className="flex items-center justify-between border-t border-plum/8 px-5 py-3 text-xs text-plum/60">
                                        <span>Page {communitiesData.number + 1} of {communitiesData.totalPages}</span>
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                disabled={communityPage === 0}
                                                onClick={() => setCommunityPage((p) => Math.max(0, p - 1))}
                                                className="rounded-lg border border-plum/10 px-3 py-1 font-semibold disabled:opacity-40"
                                            >
                                                Previous
                                            </button>
                                            <button
                                                type="button"
                                                disabled={communityPage + 1 >= communitiesData.totalPages}
                                                onClick={() => setCommunityPage((p) => p + 1)}
                                                className="rounded-lg border border-plum/10 px-3 py-1 font-semibold disabled:opacity-40"
                                            >
                                                Next
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </>
            ) : null}
        </div>
    );
}

function ReportsPage() {
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [feedback, setFeedback] = useState("");
    const [filter, setFilter] = useState("ALL");
    const [updatingId, setUpdatingId] = useState(null);

    const fetchReports = () => {
        setLoading(true);
        setError("");
        reportApi.getAll()
            .then(({ data }) => setReports(Array.isArray(data) ? data : []))
            .catch((err) => setError(err.response?.data?.message || "Could not load reports from server."))
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        fetchReports();
    }, []);

    const filtered = filter === "ALL" ? reports : reports.filter((r) => r.status === filter);
    const pendingCount = reports.filter((r) => r.status === "PENDING").length;
    const resolvedCount = reports.filter((r) => r.status === "RESOLVED").length;

    return (
        <div className="space-y-6 pb-10">
            <div>
                <h1 className="text-2xl font-extrabold text-plum">Reports</h1>
                <p className="mt-1 text-sm text-plum/50">User-submitted reports and flagged content.</p>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <StatCard icon={Flag}          label="Total Reports"    value={loading ? "…" : reports.length} color="from-sunset to-orange" />
                <StatCard icon={AlertTriangle} label="Pending Review"   value={loading ? "…" : pendingCount}   color="from-orange to-coral" />
                <StatCard icon={CheckCircle2}  label="Resolved"         value={loading ? "…" : resolvedCount}  color="from-coral to-sunset" />
            </div>

            <div className="flex flex-wrap gap-2">
                {["ALL", "PENDING", "REVIEWED", "RESOLVED", "REJECTED"].map((status) => (
                    <button
                        key={status}
                        onClick={() => setFilter(status)}
                        className={`rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wide transition ${
                            filter === status ? "bg-plum text-white" : "bg-white border border-plum/10 text-plum/60 hover:border-plum/30"
                        }`}
                    >
                        {status}
                    </button>
                ))}
            </div>

            {feedback && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
                    {feedback}
                </div>
            )}

            {error && !loading && (
                <div className="flex items-center gap-2 rounded-xl border border-burgundy/20 bg-burgundy/5 px-4 py-3 text-sm text-burgundy">
                    <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
                </div>
            )}

            <div className="rounded-2xl border border-plum/8 bg-white shadow-sm overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-16 text-sm text-plum/40">Loading reports…</div>
                ) : filtered.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2 py-16">
                        <Flag className="h-8 w-8 text-plum/15" />
                        <p className="text-sm text-plum/40">No reports found.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-plum/8 bg-plum/3">
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Target</th>
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Reason / Notes</th>
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Reporter</th>
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Status</th>
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-plum/5">
                                {filtered.map((r) => (
                                    <tr key={r.reportId} className="align-top hover:bg-plum/2 transition-colors">
                                        <td className="px-5 py-3.5 text-xs font-semibold text-plum">
                                            <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${REPORT_TYPE_BADGES[String(r.targetType || "").toUpperCase()] ?? "bg-plum/10 text-plum"}`}>
                                                {r.targetType}
                                            </span>
                                            <div className="mt-1">#{r.targetId}</div>
                                        </td>
                                        <td className="px-5 py-3.5 text-xs text-plum/70 max-w-[240px]">
                                            <p>{r.reason}</p>
                                            {r.resolutionNote && (
                                                <p className="mt-1 rounded bg-plum/5 px-2 py-1 text-[11px] text-plum/60">
                                                    Note: {r.resolutionNote}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-5 py-3.5 text-xs text-plum/50">
                                            <div>{r.reportedByEmail || "—"}</div>
                                            {r.reviewedByEmail && (
                                                <div className="mt-0.5 text-[10px] text-plum/40">
                                                    Reviewed: {r.reviewedByEmail}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${REPORT_STATUS_BADGES[r.status] ?? "bg-plum/10 text-plum"}`}>
                                                {r.status}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <ReportActionBar
                                                report={r}
                                                mode="admin"
                                                busy={updatingId === r.reportId}
                                                onBusyChange={setUpdatingId}
                                                onReportUpdated={(updated) =>
                                                    setReports((prev) =>
                                                        prev.map((item) =>
                                                            item.reportId === r.reportId ? updated : item
                                                        )
                                                    )
                                                }
                                                onReportRemovedTarget={() => fetchReports()}
                                                onActionFeedback={setFeedback}
                                                onError={setError}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}

export default function AdminDashboard() {
    const { users, loading, error } = useUsers();
    return <Overview users={users} loading={loading} error={error} />;
}

export function AdminUsers() {
    const { users, loading, error } = useUsers();
    return <UsersPage users={users} loading={loading} error={error} />;
}

export function AdminAnalytics() {
    return <AnalyticsPage />;
}

export function AdminReports() {
    return <ReportsPage />;
}



