import { useEffect, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import {
    ArrowLeft,
    Users,
    Check,
    X,
    Shield,
    ShieldOff,
    UserMinus,
    Clock,
    Crown,
    Flag,
    MessageSquare,
    Plus,
    FileWarning,
} from "lucide-react";

import { communityApi, discussionApi, reportApi } from "../../../api/domain";
import { useAuth } from "../../../context/AuthContext";
import ReportModal from "../../../components/ReportModal";
import DiscussionCard from "../../../components/discussions/DiscussionCard.jsx";
import {
    CommunityAnalyticsPanel,
    DiscussionAnalyticsWidget,
} from "../../../components/dashboard/AnalyticsWidgets.jsx";
import { buildReportedIdSet } from "../../../utils/moderation";

export default function CommunityDetails() {
    const { id } = useParams();
    const { user } = useAuth();

    const [community, setCommunity] = useState(null);
    const [members, setMembers] = useState([]);
    const [membershipStatus, setMembershipStatus] = useState({ status: "NOT_MEMBER", role: null });
    const [loading, setLoading] = useState(true);
    const [joining, setJoining] = useState(false);
    const [busyUserId, setBusyUserId] = useState(null);
    const [error, setError] = useState("");
    const [actionMsg, setActionMsg] = useState("");
    const [reportMemberTarget, setReportMemberTarget] = useState(null);

    const [discussions, setDiscussions] = useState([]);
    const [discussionsLoading, setDiscussionsLoading] = useState(true);
    const [discussionsAccessDenied, setDiscussionsAccessDenied] = useState(false);
    const [discussionsError, setDiscussionsError] = useState("");
    const [reportedDiscussionIds, setReportedDiscussionIds] = useState(new Set());
    const [reportedCommentIds, setReportedCommentIds] = useState(new Set());
    const [reportedUserIds, setReportedUserIds] = useState(new Set());

    const fetchCommunityDiscussionsData = useCallback(async () => {
        try {
            const [discRes, repDiscRes, repCommentRes, repUserRes] = await Promise.all([
                discussionApi.getAll({ communityId: Number(id) }),
                reportApi.getMyTargets("DISCUSSION").catch(() => ({ data: [] })),
                reportApi.getMyTargets("DISCUSSION_COMMENT").catch(() => ({ data: [] })),
                reportApi.getMyTargets("USER").catch(() => ({ data: [] })),
            ]);
            return {
                list: Array.isArray(discRes.data) ? discRes.data : [],
                repDisc: buildReportedIdSet(repDiscRes.data),
                repComments: buildReportedIdSet(repCommentRes.data),
                repUsers: buildReportedIdSet(repUserRes.data),
                denied: false,
                error: "",
            };
        } catch (err) {
            if (err.response?.status === 403) {
                return { list: [], denied: true, error: "" };
            }
            return {
                list: null,
                denied: false,
                error: err.response?.data?.message || "Unable to load community discussions.",
            };
        }
    }, [id]);

    const loadCommunityDiscussions = useCallback(async () => {
        setDiscussionsLoading(true);
        setDiscussionsAccessDenied(false);
        setDiscussionsError("");
        const res = await fetchCommunityDiscussionsData();
        if (res.list !== null) {
            setDiscussions(res.list);
            if (res.repDisc) setReportedDiscussionIds(res.repDisc);
            if (res.repComments) setReportedCommentIds(res.repComments);
            if (res.repUsers) setReportedUserIds(res.repUsers);
        }
        setDiscussionsAccessDenied(res.denied);
        if (res.error) setDiscussionsError(res.error);
        setDiscussionsLoading(false);
    }, [fetchCommunityDiscussionsData]);

    const handleMarkReported = useCallback((targetType, targetId) => {
        const numericId = Number(targetId);
        if (!Number.isFinite(numericId)) return;
        if (targetType === "DISCUSSION") {
            setReportedDiscussionIds((prev) => new Set([...prev, numericId]));
        } else if (targetType === "DISCUSSION_COMMENT") {
            setReportedCommentIds((prev) => new Set([...prev, numericId]));
        } else if (targetType === "USER") {
            setReportedUserIds((prev) => new Set([...prev, numericId]));
        }
    }, []);

    const refreshMembers = useCallback(async () => {
        let membersResponse;
        try {
            membersResponse = await communityApi.getMembers(id, "ALL");
        } catch {
            membersResponse = await communityApi.getMembers(id);
        }
        setMembers(Array.isArray(membersResponse.data) ? membersResponse.data : []);
        const statusResponse = await communityApi.getMyMembershipStatus(id);
        setMembershipStatus(statusResponse.data || { status: "NOT_MEMBER", role: null });
    }, [id]);

    useEffect(() => {
        let cancelled = false;

        const fetchCommunity = async () => {
            setLoading(true);
            setError("");

            try {
                const [communityResponse, statusResponse] = await Promise.all([
                    communityApi.getById(id),
                    communityApi.getMyMembershipStatus(id),
                ]);

                if (cancelled) return;

                const data = communityResponse.data;

                setCommunity({
                    id: data.communityId,
                    name: data.communityName,
                    category: data.category || "General",
                    description: data.description || "",
                    createdByEmail: data.createdByEmail || "",
                    requiresApproval: Boolean(data.requiresApproval),
                });

                setMembershipStatus(statusResponse.data || { status: "NOT_MEMBER", role: null });
                try {
                    const allMembersResponse = await communityApi.getMembers(id, "ALL");
                    if (!cancelled) setMembers(Array.isArray(allMembersResponse.data) ? allMembersResponse.data : []);
                } catch {
                    const approvedMembersResponse = await communityApi.getMembers(id);
                    if (!cancelled) setMembers(Array.isArray(approvedMembersResponse.data) ? approvedMembersResponse.data : []);
                }
            } catch (err) {
                if (cancelled) return;

                setError(
                    err.response?.data?.message ||
                        "Unable to load community details. Please try again."
                );
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        fetchCommunity();
        fetchCommunityDiscussionsData().then((res) => {
            if (cancelled) return;
            if (res.list !== null) {
                setDiscussions(res.list);
                if (res.repDisc) setReportedDiscussionIds(res.repDisc);
                if (res.repComments) setReportedCommentIds(res.repComments);
                if (res.repUsers) setReportedUserIds(res.repUsers);
            }
            setDiscussionsAccessDenied(res.denied);
            setDiscussionsError(res.error || "");
            setDiscussionsLoading(false);
        });

        return () => {
            cancelled = true;
        };
    }, [id, fetchCommunityDiscussionsData]);

    const userEmail = String(user?.email || "").toLowerCase();
    const isJoined = ["APPROVED", "PENDING"].includes(membershipStatus.status);
    const isPending = membershipStatus.status === "PENDING";

    const isAdmin = String(user?.role || "").toLowerCase() === "admin";
    const isCreator = Boolean(
        userEmail &&
            community?.createdByEmail &&
            community.createdByEmail.toLowerCase() === userEmail
    );
    const isApprovedModerator = membershipStatus.role === "MODERATOR"
        && membershipStatus.status === "APPROVED";

    const canManageRoles = isAdmin || isCreator;
    const canModerateMembers = isAdmin || isCreator || isApprovedModerator;
    const canParticipateInDiscussions =
        canModerateMembers || !community?.requiresApproval || membershipStatus.status === "APPROVED";
    const moderatedCommunityIds = canModerateMembers
        ? new Set([Number(id)])
        : new Set();
    const canViewModeratorAnalytics = canModerateMembers;
    const canViewDiscussionAnalytics =
        canViewModeratorAnalytics || !community?.requiresApproval || isJoined;

    const approvedMembers = members.filter((m) => m.status === "APPROVED");
    const pendingMembers = members.filter((m) => m.status === "PENDING");

    const toggleJoin = async () => {
        if (joining || !community) return;

        setJoining(true);
        setError("");
        setActionMsg("");

        try {
            if (isJoined) {
                await communityApi.leave(id);
                setMembershipStatus({ status: "NOT_MEMBER", role: null });
            } else {
                const response = await communityApi.join(id);
                setMembershipStatus({
                    status: response.data?.status || "APPROVED",
                    role: response.data?.role || "MEMBER",
                });
            }
            await refreshMembers();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    `Unable to ${isJoined ? "leave" : "join"} this community. Please try again.`
            );
        } finally {
            setJoining(false);
        }
    };

    const handleApprove = async (targetUserId, name) => {
        setBusyUserId(targetUserId);
        setError("");
        setActionMsg("");
        try {
            await communityApi.approveMember(id, targetUserId);
            await refreshMembers();
            setActionMsg(`Approved ${name || "member"}.`);
        } catch (err) {
            setError(err.response?.data?.message || "Could not approve member.");
        } finally {
            setBusyUserId(null);
        }
    };

    const handleReject = async (targetUserId, name) => {
        setBusyUserId(targetUserId);
        setError("");
        setActionMsg("");
        try {
            await communityApi.rejectMember(id, targetUserId);
            await refreshMembers();
            setActionMsg(`Rejected ${name || "request"}.`);
        } catch (err) {
            setError(err.response?.data?.message || "Could not reject request.");
        } finally {
            setBusyUserId(null);
        }
    };

    const handleRemoveMember = async (targetUserId, name) => {
        if (!window.confirm(`Remove ${name || "this member"} from ${community.name}?`)) {
            return;
        }
        setBusyUserId(targetUserId);
        setError("");
        setActionMsg("");
        try {
            await communityApi.removeMember(id, targetUserId);
            await refreshMembers();
            setActionMsg(`Removed ${name || "member"} from community.`);
        } catch (err) {
            setError(err.response?.data?.message || "Could not remove member.");
        } finally {
            setBusyUserId(null);
        }
    };

    const handleRoleChange = async (targetUserId, newRole, name) => {
        setBusyUserId(targetUserId);
        setError("");
        setActionMsg("");
        try {
            await communityApi.updateMemberRole(id, targetUserId, newRole);
            await refreshMembers();
            setActionMsg(
                newRole === "MODERATOR"
                    ? `Promoted ${name || "member"} to Moderator.`
                    : `Changed ${name || "member"} role to Member.`
            );
        } catch (err) {
            setError(err.response?.data?.message || "Could not update member role.");
        } finally {
            setBusyUserId(null);
        }
    };

    if (loading) {
        return (
            <div className="rounded-2xl bg-white p-8 text-center text-plum/60">
                Loading community details...
            </div>
        );
    }

    if (error && !community) {
        return (
            <div className="rounded-2xl bg-white p-8 text-center">
                <h2 className="text-xl font-bold text-plum">
                    Unable to load community
                </h2>
                <p className="mt-3 text-sm text-red-600">{error}</p>
                <Link
                    to="/dashboard/communities"
                    className="mt-4 inline-block text-sm font-semibold text-plum underline"
                >
                    Back to Communities
                </Link>
            </div>
        );
    }

    if (!community) {
        return (
            <div className="rounded-2xl bg-white p-8 text-center">
                <h2 className="text-xl font-bold text-plum">
                    Community not found
                </h2>
                <Link
                    to="/dashboard/communities"
                    className="mt-4 inline-block text-sm font-semibold text-plum underline"
                >
                    Back to Communities
                </Link>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-3xl space-y-6 pb-10">
            <ReportModal
                isOpen={Boolean(reportMemberTarget)}
                onClose={() => setReportMemberTarget(null)}
                targetType="USER"
                targetId={reportMemberTarget?.userId}
                targetLabel={`User: ${reportMemberTarget?.fullName || reportMemberTarget?.email || "Member"}`}
                onSubmitted={() => {
                    if (reportMemberTarget?.userId != null) {
                        handleMarkReported("USER", reportMemberTarget.userId);
                    }
                }}
            />

            <Link
                to="/dashboard/communities"
                className="inline-flex items-center gap-2 text-sm font-medium text-plum/60 hover:text-plum"
            >
                <ArrowLeft size={17} />
                Back to Communities
            </Link>

            <div className="rounded-2xl border border-plum/10 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-sunset/15 text-plum">
                        <Users size={30} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-plum/5 px-3 py-1 text-xs font-semibold text-plum">
                            {community.category}
                        </span>
                        {community.requiresApproval && (
                            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                                Approval Required
                            </span>
                        )}
                    </div>
                </div>

                <h1 className="mt-4 text-2xl font-bold text-plum sm:text-3xl">
                    {community.name}
                </h1>

                <p className="mt-3 leading-7 text-plum/60">
                    {community.description}
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-plum/60">
                    <span className="inline-flex items-center gap-1.5">
                        <Users size={18} />
                        {approvedMembers.length.toLocaleString()} active member
                        {approvedMembers.length !== 1 ? "s" : ""}
                    </span>
                    {community.createdByEmail && (
                        <span className="text-xs text-plum/45">
                            Created by {community.createdByEmail}
                        </span>
                    )}
                </div>

                {error && (
                    <p className="mt-4 rounded-xl bg-red-50 px-3.5 py-2 text-sm text-red-600">
                        {error}
                    </p>
                )}

                {actionMsg && (
                    <p className="mt-4 rounded-xl bg-emerald-50 px-3.5 py-2 text-sm font-medium text-emerald-700">
                        {actionMsg}
                    </p>
                )}

                {!isCreator && (
                    <button
                        onClick={toggleJoin}
                        disabled={joining}
                        className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition sm:w-auto disabled:cursor-not-allowed disabled:opacity-60 ${
                            isPending
                                ? "border border-amber-300 bg-amber-50 text-amber-800 hover:bg-red-50 hover:text-red-600"
                                : isJoined
                                  ? "border border-plum/20 bg-white text-plum hover:bg-red-50 hover:text-red-600"
                                  : "bg-plum text-white hover:bg-plum/90"
                        }`}
                    >
                        {joining ? (
                            "Please wait..."
                        ) : isPending ? (
                            <>
                                <Clock size={17} />
                                Pending Approval (Cancel Request)
                            </>
                        ) : isJoined ? (
                            <>
                                <Check size={17} />
                                Joined
                            </>
                        ) : community.requiresApproval ? (
                            "Request to Join"
                        ) : (
                            "Join Community"
                        )}
                    </button>
                )}
            </div>

            {/* Pending Join Requests (Moderators / Creator / Admin) */}
            {canModerateMembers && pendingMembers.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-6 shadow-sm">
                    <h2 className="text-base font-bold text-plum">
                        Pending Join Requests ({pendingMembers.length})
                    </h2>
                    <p className="mt-0.5 text-xs text-plum/60">
                        Review members waiting to join {community.name}.
                    </p>

                    <div className="mt-4 divide-y divide-plum/10">
                        {pendingMembers.map((member) => {
                            const busy = busyUserId === member.userId;
                            return (
                                <div
                                    key={member.userId}
                                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                >
                                    <div>
                                        <p className="text-sm font-semibold text-plum">
                                            {member.fullName || member.email}
                                        </p>
                                        <p className="text-xs text-plum/50">
                                            {member.email}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() =>
                                                handleApprove(member.userId, member.fullName)
                                            }
                                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                        >
                                            <Check size={14} /> Approve
                                        </button>
                                        <button
                                            type="button"
                                            disabled={busy}
                                            onClick={() =>
                                                handleReject(member.userId, member.fullName)
                                            }
                                            className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                                        >
                                            <X size={14} /> Reject
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Members & Moderator Role Management */}
            <div className="rounded-2xl border border-plum/10 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h2 className="text-base font-bold text-plum">
                            Members & Moderators ({approvedMembers.length})
                        </h2>
                        <p className="text-xs text-plum/50">
                            {canManageRoles
                                ? "Promote trusted members to Moderator or manage membership."
                                : canModerateMembers
                                  ? "Manage community members."
                                  : "Active members in this community."}
                        </p>
                    </div>
                </div>

                {approvedMembers.length === 0 ? (
                    <p className="mt-4 text-sm text-plum/50">No active members yet.</p>
                ) : (
                    <div className="mt-4 divide-y divide-plum/8">
                        {approvedMembers.map((member) => {
                            const memberEmail = String(member.email || "").toLowerCase();
                            const memberIsCreator =
                                community.createdByEmail &&
                                memberEmail === community.createdByEmail.toLowerCase();
                            const memberIsMod = member.role === "MODERATOR";
                            const isSelf = userEmail && memberEmail === userEmail;
                            const busy = busyUserId === member.userId;

                            return (
                                <div
                                    key={member.userId}
                                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                                >
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="text-sm font-semibold text-plum">
                                                {member.fullName || member.email}
                                            </p>

                                            {memberIsCreator ? (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-plum/10 px-2.5 py-0.5 text-[11px] font-bold text-plum">
                                                    <Crown size={11} /> Creator
                                                </span>
                                            ) : memberIsMod ? (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-sunset/15 px-2.5 py-0.5 text-[11px] font-bold text-sunset">
                                                    <Shield size={11} /> Moderator
                                                </span>
                                            ) : (
                                                <span className="rounded-full bg-plum/5 px-2.5 py-0.5 text-[11px] font-medium text-plum/60">
                                                    Member
                                                </span>
                                            )}

                                            {isSelf && (
                                                <span className="text-[11px] text-plum/40">(You)</span>
                                            )}
                                        </div>
                                        <p className="text-xs text-plum/50">{member.email}</p>
                                    </div>

                                    {!memberIsCreator && !isSelf && (
                                        <div className="flex flex-wrap items-center gap-2">
                                            {canManageRoles && (
                                                <button
                                                    type="button"
                                                    disabled={busy}
                                                    onClick={() =>
                                                        handleRoleChange(
                                                            member.userId,
                                                            memberIsMod ? "MEMBER" : "MODERATOR",
                                                            member.fullName
                                                        )
                                                    }
                                                    className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                                                        memberIsMod
                                                            ? "border-plum/15 text-plum/70 hover:bg-plum/5"
                                                            : "border-sunset/40 bg-sunset/10 text-sunset hover:bg-sunset/20"
                                                    }`}
                                                >
                                                    {memberIsMod ? (
                                                        <>
                                                            <ShieldOff size={13} /> Demote
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Shield size={13} /> Make Moderator
                                                        </>
                                                    )}
                                                </button>
                                            )}

                                            {canModerateMembers && (
                                                <button
                                                    type="button"
                                                    disabled={busy}
                                                    onClick={() =>
                                                        handleRemoveMember(
                                                            member.userId,
                                                            member.fullName
                                                        )
                                                    }
                                                    className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                                                >
                                                    <UserMinus size={13} /> Remove
                                                </button>
                                            )}

                                            {(() => {
                                                const memberReported = reportedUserIds.has(Number(member.userId));
                                                return (
                                                    <button
                                                        type="button"
                                                        disabled={memberReported}
                                                        onClick={() => !memberReported && setReportMemberTarget(member)}
                                                        title={memberReported ? "Already reported" : "Report user"}
                                                        className={`inline-flex items-center gap-1 rounded-xl border p-1.5 text-[11px] font-semibold transition ${
                                                            memberReported
                                                                ? "cursor-default border-burgundy/25 bg-burgundy/5 text-burgundy"
                                                                : "border-plum/10 text-plum/40 hover:border-burgundy/30 hover:text-burgundy"
                                                        }`}
                                                    >
                                                        <Flag size={13} />
                                                        {memberReported && <span>Reported</span>}
                                                    </button>
                                                );
                                            })()}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {canModerateMembers && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sunset/25 bg-sunset/6 p-4 shadow-xs">
                    <div>
                        <p className="text-sm font-bold text-plum">Community Moderation Tools</p>
                        <p className="text-xs text-plum/60">
                            Review flagged reports and manage discussions scoped to {community.name}.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            to={`/dashboard/moderator/flagged?communityId=${community.id}`}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-plum border border-plum/12 hover:border-sunset/40 hover:text-sunset"
                        >
                            <FileWarning size={14} /> Flagged Reports
                        </Link>
                        <Link
                            to={`/dashboard/moderator/discussions?communityId=${community.id}`}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-plum px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110"
                        >
                            <MessageSquare size={14} /> Manage Discussions
                        </Link>
                    </div>
                </div>
            )}

            {/* Community Discussions */}
            <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-bold text-plum">
                            Community Discussions ({discussions.length})
                        </h2>
                        <p className="text-xs text-plum/50">
                            Discuss topics, share suggestions, and tag experts in {community.name}.
                        </p>
                    </div>
                    {canParticipateInDiscussions && (
                        <Link
                            to={`/dashboard/discuss/new?communityId=${community.id}`}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-burgundy to-plum px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-110"
                        >
                            <Plus size={14} /> Start Community Discussion
                        </Link>
                    )}
                </div>

                {discussionsLoading ? (
                    <div className="rounded-2xl border border-plum/8 bg-white p-8 text-center text-sm text-plum/45">
                        Loading community discussions…
                    </div>
                ) : discussionsAccessDenied ? (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-6 text-sm text-amber-900">
                        Approved community membership is required to view and post discussions in{" "}
                        <span className="font-semibold">{community.name}</span>.
                    </div>
                ) : discussionsError ? (
                    <div className="rounded-2xl border border-burgundy/20 bg-burgundy/5 p-5 text-sm text-burgundy">
                        {discussionsError}
                    </div>
                ) : discussions.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-plum/15 bg-white p-10 text-center">
                        <p className="text-sm font-semibold text-plum/60">
                            No discussions in this community yet.
                        </p>
                        {canParticipateInDiscussions && (
                            <Link
                                to={`/dashboard/discuss/new?communityId=${community.id}`}
                                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-sunset px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
                            >
                                <Plus size={14} /> Start Community Discussion
                            </Link>
                        )}
                    </div>
                ) : (
                    <div className="space-y-4">
                        {discussions.map((d) => (
                            <DiscussionCard
                                key={d.id}
                                discussion={d}
                                currentUser={user}
                                moderatedCommunityIds={moderatedCommunityIds}
                                communityNameById={{ [Number(community.id)]: community.name }}
                                reportedDiscussionIds={reportedDiscussionIds}
                                reportedCommentIds={reportedCommentIds}
                                onMarkReported={handleMarkReported}
                                onUpdated={loadCommunityDiscussions}
                            />
                        ))}
                    </div>
                )}
            </div>

            {canViewModeratorAnalytics && (
                <div className="space-y-3">
                    <h2 className="text-lg font-bold text-plum">
                        Moderator Community Analytics
                    </h2>
                    <CommunityAnalyticsPanel communityId={community.id} />
                </div>
            )}

            {!canViewModeratorAnalytics && canViewDiscussionAnalytics && (
                <div className="space-y-3">
                    <h2 className="text-lg font-bold text-plum">
                        Community Discussion Insights
                    </h2>
                    <DiscussionAnalyticsWidget
                        communityId={community.id}
                        title={`${community.name} Discussion Insights`}
                    />
                </div>
            )}
        </div>
    );
}
