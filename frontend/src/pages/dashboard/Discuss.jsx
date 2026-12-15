import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { communityApi, discussionApi, reportApi } from "../../api/domain";
import { useAuth } from "../../context/AuthContext";
import { DiscussionAnalyticsWidget } from "../../components/dashboard/AnalyticsWidgets.jsx";
import DiscussionCard from "../../components/discussions/DiscussionCard.jsx";
import MySubmittedReports from "../../components/moderation/MySubmittedReports.jsx";
import {
    buildReportedIdSet,
    resolveModeratedCommunityIds,
} from "../../utils/moderation";

export default function Discuss() {
    const { user } = useAuth();
    const [discussions, setDiscussions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [filter, setFilter] = useState("All");
    const [typeFilter, setTypeFilter] = useState("ALL");
    const [communityFilter, setCommunityFilter] = useState("ALL");

    const [moderatedCommunityIds, setModeratedCommunityIds] = useState(new Set());
    const [communityNameById, setCommunityNameById] = useState({});
    const [reportedDiscussionIds, setReportedDiscussionIds] = useState(new Set());
    const [reportedCommentIds, setReportedCommentIds] = useState(new Set());
    const [reportRefreshKey, setReportRefreshKey] = useState(0);

    const fetchDiscussionsData = useCallback(async () => {
        try {
            const [discRes, commRes, repDiscRes, repCommentRes] = await Promise.all([
                discussionApi.getAll(),
                communityApi.getAll().catch(() => ({ data: [] })),
                reportApi.getMyTargets("DISCUSSION").catch(() => ({ data: [] })),
                reportApi.getMyTargets("DISCUSSION_COMMENT").catch(() => ({ data: [] })),
            ]);

            const list = Array.isArray(discRes.data) ? discRes.data : [];
            const communities = Array.isArray(commRes.data) ? commRes.data : [];
            const nameMap = {};
            communities.forEach((c) => {
                if (c.communityId != null) {
                    nameMap[Number(c.communityId)] = c.communityName;
                }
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
                error: "",
            };
        } catch (err) {
            return {
                list: null,
                error: err.response?.data?.message || "Failed to load discussions.",
            };
        }
    }, [user]);

    const loadDiscussions = useCallback(async () => {
        setLoadError("");
        const res = await fetchDiscussionsData();
        if (res.list) {
            setDiscussions(res.list);
            setCommunityNameById(res.nameMap);
            setReportedDiscussionIds(res.repDisc);
            setReportedCommentIds(res.repComments);
            setModeratedCommunityIds(res.modSet);
        } else if (res.error) {
            setLoadError(res.error);
        }
        setLoading(false);
    }, [fetchDiscussionsData]);

    useEffect(() => {
        let cancelled = false;
        fetchDiscussionsData().then((res) => {
            if (cancelled) return;
            if (res.list) {
                setDiscussions(res.list);
                setCommunityNameById(res.nameMap);
                setReportedDiscussionIds(res.repDisc);
                setReportedCommentIds(res.repComments);
                setModeratedCommunityIds(res.modSet);
                setLoadError("");
            } else if (res.error) {
                setLoadError(res.error);
            }
            setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [fetchDiscussionsData]);

    const handleMarkReported = useCallback((targetType, targetId) => {
        const numericId = Number(targetId);
        if (!Number.isFinite(numericId)) return;
        if (targetType === "DISCUSSION") {
            setReportedDiscussionIds((prev) => new Set([...prev, numericId]));
        } else if (targetType === "DISCUSSION_COMMENT") {
            setReportedCommentIds((prev) => new Set([...prev, numericId]));
        }
        setReportRefreshKey((k) => k + 1);
    }, []);

    const categories = ["All", ...new Set(discussions.map((d) => d.category))];
    const discussionCommunityIds = [
        ...new Set(discussions.map((d) => d.communityId).filter((id) => id != null)),
    ];

    const filtered = discussions.filter((d) => {
        const matchCategory = filter === "All" || d.category === filter;
        const matchType =
            typeFilter === "ALL" ||
            String(d.discussionType || "DISCUSSION").toUpperCase() === typeFilter;
        const matchCommunity =
            communityFilter === "ALL" ||
            (communityFilter === "GLOBAL"
                ? d.communityId == null
                : Number(d.communityId) === Number(communityFilter));
        return matchCategory && matchType && matchCommunity;
    });

    return (
        <div className="space-y-6 pb-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-extrabold text-plum">Discussions</h1>
                    <p className="mt-1 text-sm text-plum/50">
                        {loading
                            ? "Loading..."
                            : `${discussions.length} discussion${
                                  discussions.length !== 1 ? "s" : ""
                              } started`}
                    </p>
                </div>
                <Link
                    to="/dashboard/discuss/new"
                    className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-burgundy to-plum px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-plum/20 transition hover:brightness-110"
                >
                    <Plus className="h-4 w-4" /> New Discussion
                </Link>
            </div>

            <DiscussionAnalyticsWidget title="Platform Discussion Insights" />

            {loadError && (
                <div className="rounded-xl border border-burgundy/20 bg-burgundy/5 px-4 py-3 text-sm text-burgundy">
                    {loadError}
                </div>
            )}

            {!loading && discussions.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-plum/15 bg-white py-20 text-center">
                    <p className="text-4xl">💬</p>
                    <p className="mt-3 text-base font-semibold text-plum/50">
                        No discussions yet
                    </p>
                    <p className="mt-1 text-sm text-plum/30">
                        Start a topic and get insights from your community
                    </p>
                    <Link
                        to="/dashboard/discuss/new"
                        className="mt-5 rounded-xl bg-gradient-to-r from-burgundy to-plum px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-110"
                    >
                        Start a Discussion
                    </Link>
                </div>
            ) : (
                <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            {categories.length > 2 &&
                                categories.map((cat) => (
                                    <button
                                        key={cat}
                                        type="button"
                                        onClick={() => setFilter(cat)}
                                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                                            filter === cat
                                                ? "border-sunset bg-sunset/10 text-sunset"
                                                : "border-plum/10 bg-white text-plum/60 hover:border-sunset/40 hover:text-sunset"
                                        }`}
                                    >
                                        {cat}
                                    </button>
                                ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {discussionCommunityIds.length > 0 && (
                                <select
                                    aria-label="Filter by community"
                                    value={communityFilter}
                                    onChange={(e) => setCommunityFilter(e.target.value)}
                                    className="rounded-lg border border-plum/10 bg-white px-2.5 py-1 text-xs font-semibold text-plum outline-none focus:border-sunset"
                                >
                                    <option value="ALL">All Scopes</option>
                                    <option value="GLOBAL">Global Only</option>
                                    {discussionCommunityIds.map((cId) => (
                                        <option key={cId} value={String(cId)}>
                                            {communityNameById[Number(cId)] || `Community #${cId}`}
                                        </option>
                                    ))}
                                </select>
                            )}

                            <div className="flex flex-wrap gap-1.5">
                                {[
                                    { value: "ALL", label: "All Types" },
                                    { value: "DISCUSSION", label: "Discussions" },
                                    { value: "ADVICE", label: "Advice" },
                                    { value: "SUGGESTION", label: "Suggestions" },
                                ].map((t) => (
                                    <button
                                        key={t.value}
                                        type="button"
                                        onClick={() => setTypeFilter(t.value)}
                                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                                            typeFilter === t.value
                                                ? "border-plum bg-plum text-white"
                                                : "border-plum/10 bg-white text-plum/60 hover:border-plum/30"
                                        }`}
                                    >
                                        {t.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="space-y-4">
                        {filtered.map((d) => (
                            <DiscussionCard
                                key={d.id}
                                discussion={d}
                                currentUser={user}
                                moderatedCommunityIds={moderatedCommunityIds}
                                communityNameById={communityNameById}
                                reportedDiscussionIds={reportedDiscussionIds}
                                reportedCommentIds={reportedCommentIds}
                                onMarkReported={handleMarkReported}
                                onUpdated={loadDiscussions}
                            />
                        ))}
                    </div>

                    {filtered.length === 0 && !loading && (
                        <p className="py-10 text-center text-sm text-plum/40">
                            No discussions match these filters.
                        </p>
                    )}
                </>
            )}

            <MySubmittedReports refreshKey={reportRefreshKey} />
        </div>
    );
}
