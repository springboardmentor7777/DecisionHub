import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
    ShieldCheck, CheckCircle2,
    XCircle, Clock, AlertTriangle, Flag, BarChart3,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { communityApi, decisionApi, discussionApi, reportApi } from "../../api/domain";
import {
    CommunityAnalyticsPanel,
    DiscussionAnalyticsWidget,
} from "../../components/dashboard/AnalyticsWidgets.jsx";
import DiscussionCard from "../../components/discussions/DiscussionCard.jsx";
import ReportActionBar from "../../components/moderation/ReportActionBar.jsx";
import {
    REPORT_STATUS_BADGES,
    REPORT_TYPE_BADGES,
    buildReportedIdSet,
    deriveModeratorReportOverviewFromData,
    deriveModeratorReportOverviewFromError,
    resolveModeratedCommunityIds,
} from "../../utils/moderation";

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

const STATUS_STYLES = {
    OPEN:   "bg-sunset/10 text-sunset",
    CLOSED: "bg-plum/10 text-plum/50",
    DRAFT:  "bg-orange/10 text-orange",
};

const VISIBILITY_STYLES = {
    PUBLIC:  "bg-emerald-50 text-emerald-600",
    PRIVATE: "bg-plum/8 text-plum/50",
};

function useDecisions() {
    const [decisions, setDecisions] = useState([]);
    const [loading, setLoading]     = useState(true);
    const [error, setError]         = useState("");
    useEffect(() => {
        decisionApi.getAll()
            .then(({ data }) => setDecisions(Array.isArray(data) ? data : []))
            .catch(() => setError("Could not load decisions from server."))
            .finally(() => setLoading(false));
    }, []);
    return { decisions, loading, error };
}

function DecisionsTable({ decisions, loading, error }) {
    if (loading) return <div className="flex items-center justify-center py-16 text-sm text-plum/40">Loading…</div>;
    if (error)   return <div className="flex items-center justify-center gap-2 py-16 text-sm text-burgundy"><AlertTriangle className="h-4 w-4" />{error}</div>;
    if (decisions.length === 0) return (
        <div className="flex flex-col items-center justify-center gap-2 py-16">
            <ShieldCheck className="h-8 w-8 text-plum/20" />
            <p className="text-sm text-plum/40">No decisions found.</p>
        </div>
    );
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-sm">
                <thead>
                    <tr className="border-b border-plum/8 bg-plum/3">
                        <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Title</th>
                        <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Status</th>
                        <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Visibility</th>
                        <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Created</th>
                        <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Ends</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-plum/5">
                    {decisions.map((d) => (
                        <tr key={d.decisionId ?? d.id} className="hover:bg-plum/2 transition-colors">
                            <td className="px-5 py-3.5">
                                <p className="font-medium text-plum truncate max-w-[200px]">{d.title}</p>
                                {d.description && <p className="text-xs text-plum/40 truncate max-w-[200px]">{d.description}</p>}
                            </td>
                            <td className="px-5 py-3.5">
                                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${STATUS_STYLES[d.status] ?? "bg-plum/10 text-plum"}`}>
                                    {d.status}
                                </span>
                            </td>
                            <td className="px-5 py-3.5">
                                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${VISIBILITY_STYLES[d.visibility] ?? "bg-plum/10 text-plum"}`}>
                                    {d.visibility}
                                </span>
                            </td>
                            <td className="px-5 py-3.5 text-xs text-plum/40">
                                <span className="flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    {d.createdAt ? new Date(d.createdAt).toLocaleDateString() : "—"}
                                </span>
                            </td>
                            <td className="px-5 py-3.5 text-xs text-plum/40">
                                {d.endsAt ? new Date(d.endsAt).toLocaleDateString() : <span className="text-plum/20">No end date</span>}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

// ── OVERVIEW ──────────────────────────────────────────────────────────────────
export default function ModeratorDashboard() {
    const { user } = useAuth();
    const { decisions, loading, error } = useDecisions();
    const [reportOverview, setReportOverview] = useState({
        status: "loading",
        pendingCount: "—",
        totalCount: 0,
        message: "",
    });
    const hour = new Date().getHours();
    const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

    useEffect(() => {
        let cancelled = false;
        reportApi.getModeratorReports()
            .then(({ data }) => {
                if (!cancelled) setReportOverview(deriveModeratorReportOverviewFromData(data));
            })
            .catch((err) => {
                if (!cancelled) setReportOverview(deriveModeratorReportOverviewFromError(err));
            });
        return () => { cancelled = true; };
    }, []);

    const open   = decisions.filter((d) => d.status === "OPEN").length;
    const closed = decisions.filter((d) => d.status === "CLOSED").length;
    return (
        <div className="space-y-8 pb-10">
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-orange via-plum to-orange p-6 text-white shadow-lg sm:p-8">
                <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-sunset/20 blur-3xl" />
                <div className="relative z-10">
                    <p className="text-sm font-medium text-ivory/70">{greeting} 👋</p>
                    <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                        Moderator Panel, <span className="text-coral">{user?.name?.split(" ")[0]}!</span>
                    </h1>
                    <p className="mt-2 text-sm text-ivory/70">Review decisions, manage discussions and keep the community healthy.</p>
                </div>
            </div>

            <div>
                <h2 className="mb-4 text-base font-bold text-plum">Content Overview</h2>
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <StatCard icon={ShieldCheck}  label="Total Decisions" value={decisions.length}              color="from-sunset to-orange" />
                    <StatCard icon={CheckCircle2} label="Open"            value={open}                          color="from-coral to-sunset" />
                    <StatCard icon={XCircle}      label="Closed"          value={closed}                        color="from-burgundy to-plum" />
                    <StatCard icon={Flag}         label="Pending Flagged" value={reportOverview.pendingCount}   color="from-orange to-coral" />
                </div>
                {reportOverview.message && (
                    <div
                        className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
                            reportOverview.status === "forbidden" || reportOverview.status === "error"
                                ? "border-burgundy/25 bg-burgundy/5 text-burgundy"
                                : "border-amber-200 bg-amber-50/70 text-amber-900"
                        }`}
                    >
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>{reportOverview.message}</span>
                    </div>
                )}
            </div>

            <div>
                <h2 className="mb-4 text-base font-bold text-plum">Recent Decisions</h2>
                <div className="rounded-2xl border border-plum/8 bg-white shadow-sm overflow-hidden">
                    <DecisionsTable decisions={decisions.slice(0, 5)} loading={loading} error={error} />
                </div>
            </div>
        </div>
    );
}

export function ModeratorFlagged() {
    const [searchParams, setSearchParams] = useSearchParams();
    const initialCommunityId = searchParams.get("communityId") || "";
    const [selectedCommunityId, setSelectedCommunityId] = useState(initialCommunityId);
    const [communityNames, setCommunityNames] = useState({});
    const [flags, setFlags]     = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError]     = useState("");
    const [forbidden, setForbidden] = useState(false);
    const [feedback, setFeedback] = useState("");
    const [filter, setFilter]   = useState("ALL");
    const [updatingId, setUpdatingId] = useState(null);

    const fetchReportsData = useCallback(async () => {
        try {
            const commParam = selectedCommunityId ? Number(selectedCommunityId) : undefined;
            const [repRes, commRes] = await Promise.all([
                reportApi.getModeratorReports(commParam),
                communityApi.getAll().catch(() => ({ data: [] })),
            ]);
            const map = {};
            (Array.isArray(commRes.data) ? commRes.data : []).forEach((c) => {
                if (c.communityId != null) map[Number(c.communityId)] = c.communityName;
            });
            return {
                flags: Array.isArray(repRes.data) ? repRes.data : [],
                communityNames: map,
                forbidden: false,
                error: "",
            };
        } catch (err) {
            if (err.response?.status === 403) {
                return { flags: [], forbidden: true, error: "" };
            }
            return {
                flags: null,
                forbidden: false,
                error: err.response?.data?.message || "Could not load reports.",
            };
        }
    }, [selectedCommunityId]);

    const loadReports = useCallback(async () => {
        setLoading(true);
        setError("");
        setForbidden(false);
        const res = await fetchReportsData();
        if (res.flags !== null) {
            setFlags(res.flags);
            if (res.communityNames) setCommunityNames(res.communityNames);
        }
        setForbidden(res.forbidden);
        if (res.error) setError(res.error);
        setLoading(false);
    }, [fetchReportsData]);

    useEffect(() => {
        let cancelled = false;
        fetchReportsData().then((res) => {
            if (cancelled) return;
            if (res.flags !== null) {
                setFlags(res.flags);
                if (res.communityNames) setCommunityNames(res.communityNames);
            }
            setForbidden(res.forbidden);
            setError(res.error || "");
            setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [fetchReportsData]);

    const handleCommunityChange = (value) => {
        setSelectedCommunityId(value);
        if (value) {
            setSearchParams({ communityId: value });
        } else {
            setSearchParams({});
        }
    };

    const filtered = filter === "ALL" ? flags : flags.filter((f) => f.status === filter);
    const pending  = flags.filter((f) => f.status === "PENDING").length;
    const resolved = flags.filter((f) => f.status === "RESOLVED").length;
    const rejected = flags.filter((f) => f.status === "REJECTED").length;
    const communityIdsInFlags = [
        ...new Set(flags.map((f) => f.communityId).filter((id) => id != null)),
    ];

    return (
        <div className="space-y-6 pb-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-extrabold text-plum">Flagged Content</h1>
                    <p className="mt-1 text-sm text-plum/50">
                        Review community-scoped reports, resolve with notes, and hide or restore flagged content.
                    </p>
                </div>

                {(communityIdsInFlags.length > 0 || selectedCommunityId) && (
                    <select
                        aria-label="Filter reports by community"
                        value={selectedCommunityId}
                        onChange={(e) => handleCommunityChange(e.target.value)}
                        className="rounded-xl border border-plum/15 bg-white px-3.5 py-2 text-xs font-semibold text-plum outline-none focus:border-sunset"
                    >
                        <option value="">All Moderated Communities</option>
                        {[...new Set([
                            ...(selectedCommunityId ? [Number(selectedCommunityId)] : []),
                            ...communityIdsInFlags,
                        ])].map((cId) => (
                            <option key={cId} value={String(cId)}>
                                {communityNames[Number(cId)] || `Community #${cId}`}
                            </option>
                        ))}
                    </select>
                )}
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <StatCard icon={Flag}          label="Total Flagged" value={flags.length} color="from-sunset to-orange" />
                <StatCard icon={AlertTriangle} label="Pending"       value={pending}      color="from-orange to-coral" />
                <StatCard icon={CheckCircle2}  label="Resolved"      value={resolved}     color="from-coral to-sunset" />
                <StatCard icon={XCircle}       label="Rejected"      value={rejected}     color="from-burgundy to-plum" />
            </div>

            <div className="flex flex-wrap gap-2">
                {["ALL", "PENDING", "REVIEWED", "RESOLVED", "REJECTED"].map((s) => (
                    <button key={s} onClick={() => setFilter(s)}
                        className={`rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wide transition
                            ${filter === s ? "bg-plum text-white" : "bg-white border border-plum/10 text-plum/60 hover:border-plum/30"}`}>
                        {s}
                    </button>
                ))}
            </div>

            {feedback && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
                    {feedback}
                </div>
            )}

            {error && (
                <div className="flex items-center gap-2 rounded-xl border border-burgundy/20 bg-burgundy/5 px-4 py-3 text-sm text-burgundy">
                    <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
                </div>
            )}

            <div className="rounded-2xl border border-plum/8 bg-white shadow-sm overflow-hidden">
                {loading ? (
                    <div className="flex items-center justify-center py-16 text-sm text-plum/40">Loading reports…</div>
                ) : forbidden ? (
                    <div className="px-6 py-16 text-center text-sm text-plum/60">
                        <p className="font-semibold text-burgundy">Access restricted to moderated communities</p>
                        <p className="mt-1 text-xs text-plum/50">
                            You are not currently assigned as a moderator of any communities (or the selected community). Global non-community reports remain Admin-only.
                        </p>
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="flex flex-col items-center justify-center gap-2 py-16">
                        <Flag className="h-8 w-8 text-plum/15" />
                        <p className="text-sm text-plum/50">
                            {flags.length === 0
                                ? "No community-scoped reports submitted yet."
                                : "No items match this filter."}
                        </p>
                        {flags.length === 0 && (
                            <p className="text-xs text-plum/40">
                                Global reports without a community remain Admin-only and are reviewed on the Admin Reports page.
                            </p>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-plum/8 bg-plum/3">
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Target</th>
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Type</th>
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Reason / Notes</th>
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Reporter</th>
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Status</th>
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Date</th>
                                    <th className="px-5 py-3 text-left text-xs font-bold uppercase tracking-widest text-plum/40">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-plum/5">
                                {filtered.map((f) => (
                                    <tr key={f.reportId} className="align-top hover:bg-plum/2 transition-colors">
                                        <td className="px-5 py-3.5 text-xs font-semibold text-plum">
                                            <div>#{f.targetId}</div>
                                            {f.communityId != null && (
                                                <div className="mt-0.5 text-[10px] font-normal text-plum/50">
                                                    {communityNames[Number(f.communityId)] || `Community #${f.communityId}`}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${REPORT_TYPE_BADGES[String(f.targetType || "").toUpperCase()] ?? "bg-plum/10 text-plum"}`}>
                                                {f.targetType}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3.5 text-xs text-plum/70 max-w-[230px]">
                                            <p>{f.reason}</p>
                                            {f.resolutionNote && (
                                                <p className="mt-1 rounded bg-plum/5 px-2 py-1 text-[11px] text-plum/60">
                                                    Note: {f.resolutionNote}
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-5 py-3.5 text-xs text-plum/50">
                                            <div>{f.reportedByEmail || "—"}</div>
                                            {f.reviewedByEmail && (
                                                <div className="mt-0.5 text-[10px] text-plum/40">
                                                    Reviewed: {f.reviewedByEmail}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${REPORT_STATUS_BADGES[f.status] ?? "bg-plum/10 text-plum"}`}>
                                                {f.status}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3.5 text-xs text-plum/40">
                                            <span className="flex items-center gap-1">
                                                <Clock className="h-3 w-3" />
                                                {f.createdAt ? new Date(f.createdAt).toLocaleDateString() : "—"}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <ReportActionBar
                                                report={f}
                                                mode="moderator"
                                                busy={updatingId === f.reportId}
                                                onBusyChange={setUpdatingId}
                                                onReportUpdated={(updated) =>
                                                    setFlags((prev) =>
                                                        prev.map((item) =>
                                                            item.reportId === f.reportId ? updated : item
                                                        )
                                                    )
                                                }
                                                onReportRemovedTarget={() => loadReports()}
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

// ── DISCUSSIONS ───────────────────────────────────────────────────────────────
export function ModeratorDiscussions() {
    const { user } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const initialCommunityId = searchParams.get("communityId") || "";
    const [selectedCommunityId, setSelectedCommunityId] = useState(initialCommunityId);

    const [discussions, setDiscussions] = useState([]);
    const [communityNameById, setCommunityNameById] = useState({});
    const [moderatedCommunityIds, setModeratedCommunityIds] = useState(new Set());
    const [reportedDiscussionIds, setReportedDiscussionIds] = useState(new Set());
    const [reportedCommentIds, setReportedCommentIds] = useState(new Set());
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [forbidden, setForbidden] = useState(false);

    const fetchModeratedDiscussionsData = useCallback(async () => {
        try {
            const commParam = selectedCommunityId ? Number(selectedCommunityId) : undefined;
            const [discRes, commRes, repDiscRes, repCommentRes] = await Promise.all([
                discussionApi.getModerated(commParam),
                communityApi.getAll().catch(() => ({ data: [] })),
                reportApi.getMyTargets("DISCUSSION").catch(() => ({ data: [] })),
                reportApi.getMyTargets("DISCUSSION_COMMENT").catch(() => ({ data: [] })),
            ]);

            const list = Array.isArray(discRes.data) ? discRes.data : [];
            const nameMap = {};
            (Array.isArray(commRes.data) ? commRes.data : []).forEach((c) => {
                if (c.communityId != null) nameMap[Number(c.communityId)] = c.communityName;
            });

            const uniqueCommunityIds = [
                ...new Set(list.map((d) => d.communityId).filter((id) => id != null)),
            ];
            const modSet =
                user && uniqueCommunityIds.length > 0
                    ? await resolveModeratedCommunityIds(user, communityApi, uniqueCommunityIds)
                    : new Set();

            return {
                list,
                nameMap,
                repDisc: buildReportedIdSet(repDiscRes.data),
                repComments: buildReportedIdSet(repCommentRes.data),
                modSet,
                forbidden: false,
                error: "",
            };
        } catch (err) {
            if (err.response?.status === 403) {
                return { list: [], forbidden: true, error: "" };
            }
            return {
                list: null,
                forbidden: false,
                error: err.response?.data?.message || "Could not load moderated discussions.",
            };
        }
    }, [selectedCommunityId, user]);

    const loadModeratedDiscussions = useCallback(async () => {
        setLoading(true);
        setError("");
        setForbidden(false);
        const res = await fetchModeratedDiscussionsData();
        if (res.list !== null) {
            setDiscussions(res.list);
            if (res.nameMap) setCommunityNameById(res.nameMap);
            if (res.repDisc) setReportedDiscussionIds(res.repDisc);
            if (res.repComments) setReportedCommentIds(res.repComments);
            if (res.modSet) setModeratedCommunityIds(res.modSet);
        }
        setForbidden(res.forbidden);
        if (res.error) setError(res.error);
        setLoading(false);
    }, [fetchModeratedDiscussionsData]);

    useEffect(() => {
        let cancelled = false;
        fetchModeratedDiscussionsData().then((res) => {
            if (cancelled) return;
            if (res.list !== null) {
                setDiscussions(res.list);
                if (res.nameMap) setCommunityNameById(res.nameMap);
                if (res.repDisc) setReportedDiscussionIds(res.repDisc);
                if (res.repComments) setReportedCommentIds(res.repComments);
                if (res.modSet) setModeratedCommunityIds(res.modSet);
            }
            setForbidden(res.forbidden);
            setError(res.error || "");
            setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [fetchModeratedDiscussionsData]);

    const handleCommunityChange = (value) => {
        setSelectedCommunityId(value);
        if (value) {
            setSearchParams({ communityId: value });
        } else {
            setSearchParams({});
        }
    };

    const handleMarkReported = useCallback((targetType, targetId) => {
        const numericId = Number(targetId);
        if (!Number.isFinite(numericId)) return;
        if (targetType === "DISCUSSION") {
            setReportedDiscussionIds((prev) => new Set([...prev, numericId]));
        } else if (targetType === "DISCUSSION_COMMENT") {
            setReportedCommentIds((prev) => new Set([...prev, numericId]));
        }
    }, []);

    const communityIdsInList = [
        ...new Set(discussions.map((d) => d.communityId).filter((id) => id != null)),
    ];

    return (
        <div className="space-y-6 pb-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-extrabold text-plum">Moderated Discussions</h1>
                    <p className="mt-1 text-sm text-plum/50">
                        Inspect threads, manage replies, lock/unlock, pin, tag expert advice, and hide or delete content.
                    </p>
                </div>

                {(communityIdsInList.length > 0 || selectedCommunityId) && (
                    <select
                        aria-label="Filter discussions by community"
                        value={selectedCommunityId}
                        onChange={(e) => handleCommunityChange(e.target.value)}
                        className="rounded-xl border border-plum/15 bg-white px-3.5 py-2 text-xs font-semibold text-plum outline-none focus:border-sunset"
                    >
                        <option value="">All Moderated Communities</option>
                        {[...new Set([
                            ...(selectedCommunityId ? [Number(selectedCommunityId)] : []),
                            ...communityIdsInList,
                        ])].map((cId) => (
                            <option key={cId} value={String(cId)}>
                                {communityNameById[Number(cId)] || `Community #${cId}`}
                            </option>
                        ))}
                    </select>
                )}
            </div>

            <DiscussionAnalyticsWidget title="Accessible Discussion Analytics" />

            {loading ? (
                <div className="rounded-2xl border border-plum/8 bg-white py-12 text-center text-sm text-plum/40 shadow-sm">
                    Loading discussions…
                </div>
            ) : forbidden ? (
                <div className="rounded-2xl border border-plum/8 bg-white py-12 text-center text-sm text-plum/50 shadow-sm">
                    You are not currently assigned as a moderator of any communities.
                </div>
            ) : error ? (
                <div className="flex items-center justify-center gap-2 rounded-2xl border border-burgundy/20 bg-burgundy/5 py-12 text-sm text-burgundy shadow-sm">
                    <AlertTriangle className="h-4 w-4" /> {error}
                </div>
            ) : discussions.length === 0 ? (
                <div className="rounded-2xl border border-plum/8 bg-white py-12 text-center text-sm text-plum/40 shadow-sm">
                    No discussions found in your moderated communities.
                </div>
            ) : (
                <div className="space-y-4">
                    {discussions.map((d) => (
                        <DiscussionCard
                            key={d.id}
                            discussion={d}
                            currentUser={user}
                            moderatedCommunityIds={moderatedCommunityIds}
                            communityNameById={communityNameById}
                            reportedDiscussionIds={reportedDiscussionIds}
                            reportedCommentIds={reportedCommentIds}
                            onMarkReported={handleMarkReported}
                            onUpdated={loadModeratedDiscussions}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

// ── COMMUNITY ANALYTICS (MODERATOR) ───────────────────────────────────────────
export function ModeratorAnalytics() {
    const { user } = useAuth();
    const [communities, setCommunities] = useState([]);
    const [selectedCommunityId, setSelectedCommunityId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function loadModeratedCommunities() {
            setLoading(true);
            setError("");
            try {
                const { data } = await communityApi.getAll();
                const all = Array.isArray(data) ? data : [];
                const isAdmin = String(user?.role || "").toLowerCase() === "admin";
                const userEmail = String(user?.email || "").toLowerCase();

                let permitted = [];
                if (isAdmin) {
                    permitted = all;
                } else {
                    const checks = await Promise.all(
                        all.map(async (c) => {
                            if (c.createdByEmail && c.createdByEmail.toLowerCase() === userEmail) {
                                return c;
                            }
                            try {
                                const modRes = await communityApi.getModerators(c.communityId);
                                const mods = Array.isArray(modRes.data) ? modRes.data : [];
                                const isMod = mods.some((m) => m.email?.toLowerCase() === userEmail);
                                return isMod ? c : null;
                            } catch {
                                return null;
                            }
                        })
                    );
                    permitted = checks.filter(Boolean);
                }

                if (!cancelled) {
                    setCommunities(permitted);
                    setSelectedCommunityId(permitted.length > 0 ? permitted[0].communityId : null);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.response?.data?.message || "Could not load your moderated communities.");
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        loadModeratedCommunities();
        return () => { cancelled = true; };
    }, [user?.email, user?.role]);

    return (
        <div className="space-y-6 pb-10">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-plum">Community Analytics</h1>
                    <p className="mt-1 text-sm text-plum/50">
                        Engagement trends, membership growth, and discussion insights for your assigned communities.
                    </p>
                </div>

                {communities.length > 0 && (
                    <select
                        aria-label="Select community"
                        value={selectedCommunityId ?? ""}
                        onChange={(e) => setSelectedCommunityId(Number(e.target.value))}
                        className="rounded-xl border border-plum/15 bg-white px-4 py-2.5 text-sm font-semibold text-plum outline-none focus:border-sunset"
                    >
                        {communities.map((c) => (
                            <option key={c.communityId} value={c.communityId}>
                                {c.communityName}
                            </option>
                        ))}
                    </select>
                )}
            </div>

            {loading ? (
                <div className="rounded-2xl border border-plum/8 bg-white p-12 text-center text-sm text-plum/45 shadow-sm">
                    Loading moderated communities…
                </div>
            ) : error ? (
                <div className="flex items-center gap-2 rounded-2xl border border-burgundy/20 bg-burgundy/5 p-5 text-sm text-burgundy">
                    <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
                </div>
            ) : communities.length === 0 ? (
                <div className="space-y-6">
                    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-plum/15 bg-white py-12 text-center shadow-sm">
                        <BarChart3 className="h-9 w-9 text-plum/20" />
                        <p className="text-sm font-semibold text-plum/60">No moderated communities assigned</p>
                        <p className="max-w-md text-xs text-plum/40">
                            Community analytics are available once you create a community or are assigned as an approved community moderator.
                        </p>
                    </div>
                    <DiscussionAnalyticsWidget title="Accessible Discussion Analytics" />
                </div>
            ) : (
                <CommunityAnalyticsPanel communityId={selectedCommunityId} />
            )}
        </div>
    );
}

// ── DECISIONS ─────────────────────────────────────────────────────────────────
export function ModeratorDecisions() {
    const { decisions, loading, error } = useDecisions();
    const [statusFilter, setStatusFilter] = useState("ALL");

    const filtered = statusFilter === "ALL" ? decisions : decisions.filter((d) => d.status === statusFilter);

    return (
        <div className="space-y-6 pb-10">
            <div>
                <h1 className="text-2xl font-extrabold text-plum">Decisions</h1>
                <p className="mt-1 text-sm text-plum/50">All platform decisions available for moderation.</p>
            </div>

            <div className="flex flex-wrap gap-2">
                {["ALL", "OPEN", "CLOSED", "DRAFT"].map((s) => (
                    <button key={s} onClick={() => setStatusFilter(s)}
                        className={`rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wide transition
                            ${statusFilter === s ? "bg-plum text-white" : "bg-white border border-plum/10 text-plum/60 hover:border-plum/30"}`}>
                        {s}
                    </button>
                ))}
            </div>

            <div className="rounded-2xl border border-plum/8 bg-white shadow-sm overflow-hidden">
                <DecisionsTable decisions={filtered} loading={loading} error={error} />
            </div>
        </div>
    );
}

