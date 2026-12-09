import { useEffect, useState } from "react";
import {
    AlertTriangle,
    BarChart3,
    Calendar,
    CheckCircle2,
    Flag,
    Lock,
    MessageSquare,
    ShieldAlert,
    Sparkles,
    Users,
    Vote,
} from "lucide-react";
import { Doughnut, Line } from "react-chartjs-2";
import {
    ArcElement,
    CategoryScale,
    Chart as ChartJS,
    Filler,
    Legend,
    LineElement,
    LinearScale,
    PointElement,
    Tooltip,
} from "chart.js";
import { analyticsApi } from "../../api/domain";

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    ArcElement,
    Filler,
    Tooltip,
    Legend
);

const DEFAULT_LINE_OPTS = {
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

export function AnalyticsStatCard({ icon: Icon, label, value, subtitle, color = "from-sunset to-orange" }) {
    return (
        <div className="relative overflow-hidden rounded-2xl border border-plum/6 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
            <div className={`absolute -right-4 -top-4 h-20 w-20 rounded-full bg-gradient-to-br ${color} opacity-10`} />
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${color} shadow-md`}>
                <Icon className="h-5 w-5 text-white" />
            </div>
            <p className="mt-3.5 text-2xl font-extrabold text-plum">{value ?? "—"}</p>
            <p className="text-sm font-medium text-plum/70">{label}</p>
            {subtitle && <p className="mt-1 text-xs text-plum/45">{subtitle}</p>}
        </div>
    );
}

export function AnalyticsDateFilter({ filter, onChange }) {
    const [draftStart, setDraftStart] = useState(filter.startDate || "");
    const [draftEnd, setDraftEnd] = useState(filter.endDate || "");
    const [validationError, setValidationError] = useState("");

    const applyPreset = (days) => {
        setValidationError("");
        setDraftStart("");
        setDraftEnd("");
        onChange({ days, startDate: "", endDate: "" });
    };

    const applyCustomRange = (e) => {
        e.preventDefault();
        if (!draftStart || !draftEnd) {
            setValidationError("Select both start and end dates.");
            return;
        }
        if (draftStart > draftEnd) {
            setValidationError("Start date must be on or before end date.");
            return;
        }
        setValidationError("");
        onChange({ days: null, startDate: draftStart, endDate: draftEnd });
    };

    return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-plum/8 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-plum/50">
                    <Calendar className="h-3.5 w-3.5" /> Window
                </span>
                {[7, 30, 90].map((d) => {
                    const active = !filter.startDate && filter.days === d;
                    return (
                        <button
                            key={d}
                            type="button"
                            onClick={() => applyPreset(d)}
                            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                                active
                                    ? "bg-plum text-white"
                                    : "border border-plum/10 bg-white text-plum/60 hover:border-plum/30"
                            }`}
                        >
                            Last {d}d
                        </button>
                    );
                })}
            </div>

            <form onSubmit={applyCustomRange} className="flex flex-wrap items-center gap-2">
                <input
                    type="date"
                    aria-label="Start date"
                    value={draftStart}
                    onChange={(e) => setDraftStart(e.target.value)}
                    className="rounded-xl border border-plum/10 px-3 py-1.5 text-xs text-plum outline-none focus:border-sunset"
                />
                <span className="text-xs text-plum/40">to</span>
                <input
                    type="date"
                    aria-label="End date"
                    value={draftEnd}
                    onChange={(e) => setDraftEnd(e.target.value)}
                    className="rounded-xl border border-plum/10 px-3 py-1.5 text-xs text-plum outline-none focus:border-sunset"
                />
                <button
                    type="submit"
                    className="rounded-xl bg-sunset/10 px-3 py-1.5 text-xs font-bold text-sunset transition hover:bg-sunset/20"
                >
                    Apply
                </button>
                {validationError && (
                    <span className="text-xs font-medium text-burgundy">{validationError}</span>
                )}
            </form>
        </div>
    );
}

export function DiscussionAnalyticsSection({ data, loading, error, forbidden, title = "Discussion Analytics" }) {
    if (loading) {
        return (
            <div className="rounded-2xl border border-plum/8 bg-white p-6 text-center text-sm text-plum/45 shadow-sm">
                Loading discussion analytics…
            </div>
        );
    }

    if (forbidden) {
        return (
            <div className="flex items-center gap-3 rounded-2xl border border-burgundy/20 bg-burgundy/5 p-5 text-sm text-burgundy">
                <ShieldAlert className="h-5 w-5 shrink-0" />
                <span>You do not have permission to view discussion analytics for this private community.</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex items-center gap-2 rounded-2xl border border-burgundy/20 bg-burgundy/5 p-5 text-sm text-burgundy">
                <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
            </div>
        );
    }

    if (!data) {
        return null;
    }

    const byType = data.countByType || {};
    const discussionCount = byType.DISCUSSION ?? 0;
    const suggestionCount = byType.SUGGESTION ?? 0;
    const adviceCount = byType.ADVICE ?? 0;
    const total = data.totalDiscussions ?? 0;

    return (
        <div className="rounded-2xl border border-plum/8 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 className="text-sm font-bold text-plum">{title}</h3>
                    <p className="text-xs text-plum/45">
                        {data.startDate && data.endDate ? `${data.startDate} to ${data.endDate}` : "Visible discussions"}
                    </p>
                </div>
                <span className="rounded-full bg-plum/5 px-3 py-1 text-xs font-semibold text-plum/70">
                    Avg replies/topic: {data.averageRepliesPerDiscussion ?? 0}
                </span>
            </div>

            {total === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-plum/10 py-10 text-center">
                    <MessageSquare className="h-7 w-7 text-plum/20" />
                    <p className="text-sm font-semibold text-plum/50">No visible discussions in this scope</p>
                    <p className="text-xs text-plum/35">Discussion totals and advice breakdowns will appear once topics are posted.</p>
                </div>
            ) : (
                <div className="grid gap-5 md:grid-cols-3">
                    <div className="h-48">
                        <Doughnut
                            data={{
                                labels: ["Discussion", "Suggestion", "Advice"],
                                datasets: [{
                                    data: [discussionCount, suggestionCount, adviceCount],
                                    backgroundColor: ["#ff4f81", "#ff8c42", "#7a1f3d"],
                                    borderWidth: 0,
                                }],
                            }}
                            options={{
                                responsive: true,
                                maintainAspectRatio: false,
                                plugins: {
                                    legend: {
                                        display: true,
                                        position: "bottom",
                                        labels: { color: "#3b0d45", font: { size: 11 }, boxWidth: 10 },
                                    },
                                },
                            }}
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3 md:col-span-2 sm:grid-cols-3">
                        <div className="rounded-xl border border-plum/6 bg-plum/2 p-3.5">
                            <p className="text-xs text-plum/50">Discussions</p>
                            <p className="mt-1 text-xl font-extrabold text-plum">{total}</p>
                        </div>
                        <div className="rounded-xl border border-plum/6 bg-plum/2 p-3.5">
                            <p className="text-xs text-plum/50">Total Replies</p>
                            <p className="mt-1 text-xl font-extrabold text-plum">{data.totalReplies ?? 0}</p>
                        </div>
                        <div className="rounded-xl border border-plum/6 bg-plum/2 p-3.5">
                            <p className="text-xs text-plum/50">Suggestions</p>
                            <p className="mt-1 text-xl font-extrabold text-sunset">
                                {suggestionCount + (data.suggestionComments ?? 0)}
                            </p>
                        </div>
                        <div className="rounded-xl border border-plum/6 bg-plum/2 p-3.5">
                            <p className="flex items-center gap-1 text-xs text-plum/50">
                                <Sparkles className="h-3 w-3 text-orange" /> Highlighted
                            </p>
                            <p className="mt-1 text-xl font-extrabold text-plum">
                                {(data.highlightedDiscussions ?? 0) + (data.highlightedComments ?? 0)}
                            </p>
                        </div>
                        <div className="rounded-xl border border-plum/6 bg-plum/2 p-3.5">
                            <p className="text-xs text-plum/50">Expert Advice</p>
                            <p className="mt-1 text-xl font-extrabold text-burgundy">
                                {(data.expertAdviceDiscussions ?? 0) + (data.expertAdviceComments ?? 0)}
                            </p>
                        </div>
                        <div className="rounded-xl border border-plum/6 bg-plum/2 p-3.5">
                            <p className="flex items-center gap-1 text-xs text-plum/50">
                                <Lock className="h-3 w-3 text-plum/40" /> Locked
                            </p>
                            <p className="mt-1 text-xl font-extrabold text-plum">{data.lockedDiscussions ?? 0}</p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export function DiscussionAnalyticsWidget({ communityId = null, title = "Discussion Insights" }) {
    const [filter, setFilter] = useState({ days: 30, startDate: "", endDate: "" });
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [forbidden, setForbidden] = useState(false);

    useEffect(() => {
        let cancelled = false;

        async function load() {
            setLoading(true);
            setError("");
            setForbidden(false);
            try {
                const params = {};
                if (communityId != null) params.communityId = communityId;
                if (filter.startDate && filter.endDate) {
                    params.startDate = filter.startDate;
                    params.endDate = filter.endDate;
                } else if (filter.days) {
                    params.days = filter.days;
                }
                const res = await analyticsApi.getDiscussionAnalytics(params);
                if (!cancelled) setData(res.data);
            } catch (err) {
                if (cancelled) return;
                if (err.response?.status === 403) {
                    setForbidden(true);
                } else if (err.response?.status === 404 || err.response?.status === 405) {
                    // analytics endpoint not yet available — show empty state silently
                    if (!cancelled) setData(null);
                } else {
                    setError("");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        load();
        return () => { cancelled = true; };
    }, [communityId, filter]);

    return (
        <div className="space-y-3">
            <AnalyticsDateFilter filter={filter} onChange={setFilter} />
            <DiscussionAnalyticsSection
                data={data}
                loading={loading}
                error={error}
                forbidden={forbidden}
                title={title}
            />
        </div>
    );
}

export function CommunityAnalyticsPanel({ communityId }) {
    const [filter, setFilter] = useState({ days: 30, startDate: "", endDate: "" });
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [forbidden, setForbidden] = useState(false);

    useEffect(() => {
        if (!communityId) return undefined;
        let cancelled = false;

        async function load() {
            setLoading(true);
            setError("");
            setForbidden(false);
            try {
                const params = filter.startDate && filter.endDate
                    ? { startDate: filter.startDate, endDate: filter.endDate }
                    : { days: filter.days || 30 };
                const res = await analyticsApi.getCommunityAnalytics(communityId, params);
                if (!cancelled) setData(res.data);
            } catch (err) {
                if (cancelled) return;
                if (err.response?.status === 403) {
                    setForbidden(true);
                } else {
                    setError(err.response?.data?.message || "Could not load community analytics.");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        load();
        return () => { cancelled = true; };
    }, [communityId, filter]);

    if (!communityId) return null;

    if (forbidden) {
        return (
            <div className="flex items-center gap-3 rounded-2xl border border-burgundy/20 bg-burgundy/5 p-5 text-sm text-burgundy">
                <ShieldAlert className="h-5 w-5 shrink-0" />
                <span>Access denied: only moderators or creators of this community (or admins) can view community analytics.</span>
            </div>
        );
    }

    const trends = data?.engagementTrends || [];
    const chartData = {
        labels: trends.map((t) => t.date),
        datasets: [
            {
                label: "Votes",
                data: trends.map((t) => t.votes ?? 0),
                borderColor: "#ff4f81",
                backgroundColor: "rgba(255,79,129,0.08)",
                borderWidth: 2,
                tension: 0.35,
                fill: true,
            },
            {
                label: "Decisions",
                data: trends.map((t) => t.decisions ?? 0),
                borderColor: "#ff8c42",
                borderWidth: 2,
                tension: 0.35,
            },
            {
                label: "Discussions",
                data: trends.map((t) => t.discussions ?? 0),
                borderColor: "#7a1f3d",
                borderWidth: 2,
                tension: 0.35,
            },
            {
                label: "Comments",
                data: trends.map((t) => t.comments ?? 0),
                borderColor: "#3b0d45",
                borderWidth: 2,
                tension: 0.35,
            },
        ],
    };

    const isEmptyActivity = data
        && (data.decisionCount ?? 0) === 0
        && (data.discussionCount ?? 0) === 0
        && (data.voteCount ?? 0) === 0
        && (data.commentCount ?? 0) === 0;

    return (
        <div className="space-y-5">
            <AnalyticsDateFilter filter={filter} onChange={setFilter} />

            {loading ? (
                <div className="rounded-2xl border border-plum/8 bg-white p-10 text-center text-sm text-plum/45 shadow-sm">
                    Loading community analytics…
                </div>
            ) : error ? (
                <div className="flex items-center gap-2 rounded-2xl border border-burgundy/20 bg-burgundy/5 p-5 text-sm text-burgundy">
                    <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
                </div>
            ) : data ? (
                <>
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <AnalyticsStatCard
                            icon={Users}
                            label="Approved Members"
                            value={data.memberCount ?? 0}
                            subtitle={`${data.pendingJoinRequests ?? 0} pending requests`}
                            color="from-sunset to-orange"
                        />
                        <AnalyticsStatCard
                            icon={CheckCircle2}
                            label="Decisions"
                            value={data.decisionCount ?? 0}
                            subtitle={`${data.openDecisionCount ?? 0} open · ${data.inRangeDecisions ?? 0} in range`}
                            color="from-coral to-sunset"
                        />
                        <AnalyticsStatCard
                            icon={Vote}
                            label="Total Votes"
                            value={data.voteCount ?? 0}
                            subtitle={`${data.inRangeVotes ?? 0} votes in range`}
                            color="from-orange to-coral"
                        />
                        <AnalyticsStatCard
                            icon={Flag}
                            label="Comments & Reports"
                            value={data.commentCount ?? 0}
                            subtitle={`${data.pendingReportCount ?? 0} pending reports`}
                            color="from-burgundy to-plum"
                        />
                    </div>

                    {isEmptyActivity ? (
                        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-plum/15 bg-white py-12 text-center shadow-sm">
                            <BarChart3 className="h-8 w-8 text-plum/20" />
                            <p className="text-sm font-semibold text-plum/50">No activity recorded in {data.communityName} yet</p>
                            <p className="text-xs text-plum/35">Decisions, votes, comments, and discussion metrics will populate here.</p>
                        </div>
                    ) : (
                        <div className="rounded-2xl border border-plum/8 bg-white p-5 shadow-sm">
                            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-plum/40">
                                Community Engagement Trends ({data.startDate} to {data.endDate})
                            </p>
                            <div className="h-60">
                                <Line data={chartData} options={DEFAULT_LINE_OPTS} />
                            </div>
                        </div>
                    )}

                    <DiscussionAnalyticsSection
                        data={data.discussionAnalytics}
                        loading={false}
                        error=""
                        forbidden={false}
                        title={`${data.communityName} Discussion Breakdown`}
                    />
                </>
            ) : null}
        </div>
    );
}
