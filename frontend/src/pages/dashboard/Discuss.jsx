import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
    Plus,
    MessageSquare,
    Clock,
    Tag,
    Flag,
    Lock,
    Unlock,
    Pin,
    Sparkles,
    Lightbulb,
    CornerDownRight,
    Send,
    ChevronDown,
    ChevronUp,
} from "lucide-react";
import { discussionApi } from "../../api/domain";
import { useAuth } from "../../context/AuthContext";
import ReportModal from "../../components/ReportModal";
import { DiscussionAnalyticsWidget } from "../../components/dashboard/AnalyticsWidgets.jsx";

const CATEGORY_COLORS = {
    Tech: "bg-sunset/10 text-sunset",
    Social: "bg-coral/10 text-coral",
    Work: "bg-orange/10 text-orange",
    Lifestyle: "bg-burgundy/10 text-burgundy",
    Education: "bg-plum/10 text-plum",
    Finance: "bg-green-100 text-green-700",
    Health: "bg-blue-100 text-blue-600",
    Other: "bg-plum/6 text-plum/50",
};

const TYPE_BADGES = {
    ADVICE: {
        label: "Advice",
        className: "bg-amber-100 text-amber-800 border-amber-200",
        icon: Sparkles,
    },
    SUGGESTION: {
        label: "Suggestion",
        className: "bg-sky-100 text-sky-800 border-sky-200",
        icon: Lightbulb,
    },
};

function CommentNode({
    comment,
    discussionId,
    isLocked,
    canModerate,
    depth = 0,
    onRefresh,
    onReportComment,
}) {
    const [replying, setReplying] = useState(false);
    const [replyText, setReplyText] = useState("");
    const [isSuggestion, setIsSuggestion] = useState(false);
    const [isExpertAdvice, setIsExpertAdvice] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [actionError, setActionError] = useState("");

    const handleReplySubmit = async (e) => {
        e.preventDefault();
        if (!replyText.trim() || submitting) return;
        setSubmitting(true);
        setActionError("");
        try {
            await discussionApi.addComment(discussionId, {
                commentText: replyText.trim(),
                parentId: comment.commentId,
                suggestion: isSuggestion,
                expertAdvice: isExpertAdvice,
            });
            setReplyText("");
            setIsSuggestion(false);
            setIsExpertAdvice(false);
            setReplying(false);
            await onRefresh();
        } catch (err) {
            setActionError(err.response?.data?.message || "Could not post reply.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleHighlight = async () => {
        try {
            await discussionApi.highlightComment(
                discussionId,
                comment.commentId,
                !comment.highlighted
            );
            await onRefresh();
        } catch (err) {
            setActionError(err.response?.data?.message || "Could not update highlight.");
        }
    };

    const handleToggleExpert = async () => {
        try {
            await discussionApi.setCommentExpertAdvice(
                discussionId,
                comment.commentId,
                !comment.expertAdvice
            );
            await onRefresh();
        } catch (err) {
            setActionError(err.response?.data?.message || "Could not update expert tag.");
        }
    };

    return (
        <div
            className={`${depth > 0 ? "ml-5 border-l-2 border-plum/10 pl-3.5" : ""} space-y-2`}
        >
            <div
                className={`rounded-xl border p-3 text-xs transition ${
                    comment.highlighted
                        ? "border-sunset/40 bg-sunset/5"
                        : "border-plum/8 bg-ivory/50"
                }`}
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-plum">
                            {comment.userFullName || comment.userEmail || "Member"}
                        </span>
                        {comment.highlighted && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-sunset/15 px-2 py-0.5 text-[10px] font-bold text-sunset">
                                <Pin className="h-2.5 w-2.5" /> Highlighted
                            </span>
                        )}
                        {comment.expertAdvice && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                <Sparkles className="h-2.5 w-2.5" /> Expert Advice
                            </span>
                        )}
                        {comment.suggestion && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                                <Lightbulb className="h-2.5 w-2.5" /> Suggestion
                            </span>
                        )}
                    </div>

                    <span className="text-[10px] text-plum/40">
                        {comment.createdAt
                            ? new Date(comment.createdAt).toLocaleString()
                            : ""}
                    </span>
                </div>

                <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-plum/85">
                    {comment.hidden ? "[Hidden by moderator]" : comment.commentText}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-plum/50">
                    {!isLocked && (
                        <button
                            type="button"
                            onClick={() => setReplying((v) => !v)}
                            className="inline-flex items-center gap-1 font-semibold hover:text-sunset"
                        >
                            <CornerDownRight className="h-3 w-3" />
                            Reply
                        </button>
                    )}

                    {canModerate && (
                        <>
                            <button
                                type="button"
                                onClick={handleToggleHighlight}
                                className="inline-flex items-center gap-1 font-semibold hover:text-sunset"
                            >
                                <Pin className="h-3 w-3" />
                                {comment.highlighted ? "Unhighlight" : "Highlight"}
                            </button>

                            <button
                                type="button"
                                onClick={handleToggleExpert}
                                className="inline-flex items-center gap-1 font-semibold hover:text-amber-700"
                            >
                                <Sparkles className="h-3 w-3" />
                                {comment.expertAdvice ? "Remove Expert Tag" : "Mark Expert Advice"}
                            </button>
                        </>
                    )}

                    <button
                        type="button"
                        onClick={() => onReportComment(comment)}
                        className="inline-flex items-center gap-1 hover:text-burgundy"
                    >
                        <Flag className="h-3 w-3" />
                        Report
                    </button>
                </div>

                {actionError && (
                    <p className="mt-1.5 text-[11px] text-burgundy">{actionError}</p>
                )}

                {replying && !isLocked && (
                    <form onSubmit={handleReplySubmit} className="mt-2.5 space-y-2 border-t border-plum/8 pt-2.5">
                        <textarea
                            rows={2}
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder="Write a threaded reply..."
                            className="w-full resize-none rounded-lg border border-plum/15 bg-white px-3 py-2 text-xs text-plum outline-none focus:border-sunset"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-3">
                                <label className="flex items-center gap-1 text-[11px] text-plum/70">
                                    <input
                                        type="checkbox"
                                        checked={isSuggestion}
                                        onChange={(e) => setIsSuggestion(e.target.checked)}
                                        className="accent-sunset"
                                    />
                                    Suggestion
                                </label>
                                <label className="flex items-center gap-1 text-[11px] text-plum/70">
                                    <input
                                        type="checkbox"
                                        checked={isExpertAdvice}
                                        onChange={(e) => setIsExpertAdvice(e.target.checked)}
                                        className="accent-sunset"
                                    />
                                    Expert Advice
                                </label>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setReplying(false)}
                                    className="rounded-lg px-2.5 py-1 text-[11px] text-plum/60 hover:bg-plum/5"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={!replyText.trim() || submitting}
                                    className="inline-flex items-center gap-1 rounded-lg bg-sunset px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-40"
                                >
                                    <Send className="h-3 w-3" />
                                    {submitting ? "Posting..." : "Post Reply"}
                                </button>
                            </div>
                        </div>
                    </form>
                )}
            </div>

            {comment.replies?.length > 0 && (
                <div className="space-y-2">
                    {comment.replies.map((child) => (
                        <CommentNode
                            key={child.commentId}
                            comment={child}
                            discussionId={discussionId}
                            isLocked={isLocked}
                            canModerate={canModerate}
                            depth={depth + 1}
                            onRefresh={onRefresh}
                            onReportComment={onReportComment}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

function DiscussionCard({ discussion, currentUser, onUpdated }) {
    const {
        id,
        title,
        body,
        category,
        tags,
        replies,
        createdAt,
        createdByEmail,
        discussionType,
        locked,
        highlighted,
        expertAdvice,
    } = discussion;

    const [flagged, setFlagged] = useState(false);
    const [reportTarget, setReportTarget] = useState(null);
    const [expanded, setExpanded] = useState(false);
    const [comments, setComments] = useState([]);
    const [loadingComments, setLoadingComments] = useState(false);
    const [newComment, setNewComment] = useState("");
    const [newSuggestion, setNewSuggestion] = useState(false);
    const [newExpertAdvice, setNewExpertAdvice] = useState(false);
    const [postingComment, setPostingComment] = useState(false);
    const [cardError, setCardError] = useState("");

    const role = String(currentUser?.role || "").toLowerCase();
    const isAuthor =
        currentUser?.email &&
        createdByEmail &&
        currentUser.email.toLowerCase() === createdByEmail.toLowerCase();
    const canModerate = isAuthor || role === "admin" || role === "moderator";

    const loadComments = useCallback(async () => {
        setLoadingComments(true);
        setCardError("");
        try {
            const { data } = await discussionApi.getComments(id, true);
            setComments(Array.isArray(data) ? data : []);
        } catch (err) {
            setCardError(err.response?.data?.message || "Failed to load replies.");
        } finally {
            setLoadingComments(false);
        }
    }, [id]);

    const handleToggleExpand = () => {
        const next = !expanded;
        setExpanded(next);
        if (next) {
            loadComments();
        }
    };

    const handleAddRootComment = async (e) => {
        e.preventDefault();
        if (!newComment.trim() || postingComment || locked) return;
        setPostingComment(true);
        setCardError("");
        try {
            await discussionApi.addComment(id, {
                commentText: newComment.trim(),
                parentId: null,
                suggestion: newSuggestion,
                expertAdvice: newExpertAdvice,
            });
            setNewComment("");
            setNewSuggestion(false);
            setNewExpertAdvice(false);
            await loadComments();
            if (onUpdated) onUpdated();
        } catch (err) {
            setCardError(err.response?.data?.message || "Failed to post reply.");
        } finally {
            setPostingComment(false);
        }
    };

    const handleToggleLock = async () => {
        setCardError("");
        try {
            if (locked) {
                await discussionApi.unlock(id);
            } else {
                await discussionApi.lock(id);
            }
            if (onUpdated) onUpdated();
        } catch (err) {
            setCardError(err.response?.data?.message || "Action not allowed.");
        }
    };

    const handleToggleHighlight = async () => {
        setCardError("");
        try {
            await discussionApi.highlight(id, !highlighted);
            if (onUpdated) onUpdated();
        } catch (err) {
            setCardError(err.response?.data?.message || "Action not allowed.");
        }
    };

    const handleToggleExpertAdvice = async () => {
        setCardError("");
        try {
            await discussionApi.setExpertAdvice(id, !expertAdvice);
            if (onUpdated) onUpdated();
        } catch (err) {
            setCardError(err.response?.data?.message || "Action not allowed.");
        }
    };

    const typeMeta = TYPE_BADGES[String(discussionType || "").toUpperCase()];
    const TypeIcon = typeMeta?.icon;

    return (
        <div
            className={`rounded-2xl border bg-white p-5 shadow-sm transition-all ${
                highlighted
                    ? "border-sunset/50 ring-1 ring-sunset/20"
                    : "border-plum/8 hover:border-sunset/30 hover:shadow-md"
            }`}
        >
            <ReportModal
                isOpen={Boolean(reportTarget)}
                onClose={() => setReportTarget(null)}
                targetType={reportTarget?.targetType || "DISCUSSION"}
                targetId={reportTarget?.targetId || id}
                targetLabel={reportTarget?.targetLabel || title}
                onSubmitted={() => {
                    if (reportTarget?.targetType === "DISCUSSION") {
                        setFlagged(true);
                    }
                }}
            />

            {/* Status & Type Badges */}
            <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
                {highlighted && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sunset/15 px-2.5 py-0.5 text-[11px] font-bold text-sunset">
                        <Pin className="h-3 w-3" /> Pinned
                    </span>
                )}
                {typeMeta && (
                    <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${typeMeta.className}`}
                    >
                        <TypeIcon className="h-3 w-3" />
                        {typeMeta.label}
                    </span>
                )}
                {expertAdvice && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                        <Sparkles className="h-3 w-3" /> Expert Advice
                    </span>
                )}
                {locked && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-plum/10 px-2.5 py-0.5 text-[11px] font-semibold text-plum/70">
                        <Lock className="h-3 w-3" /> Locked
                    </span>
                )}
            </div>

            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug text-plum">{title}</p>
                    {body && (
                        <p className="mt-1.5 text-sm text-plum/60">{body}</p>
                    )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                    <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            CATEGORY_COLORS[category] ?? "bg-plum/6 text-plum/50"
                        }`}
                    >
                        {category}
                    </span>
                    <button
                        type="button"
                        onClick={() =>
                            !flagged &&
                            setReportTarget({
                                targetType: "DISCUSSION",
                                targetId: id,
                                targetLabel: `Discussion: ${title}`,
                            })
                        }
                        title={flagged ? "Already reported" : "Report discussion"}
                        className={`rounded-lg p-1.5 transition ${
                            flagged
                                ? "cursor-default text-burgundy"
                                : "text-plum/30 hover:bg-burgundy/8 hover:text-burgundy"
                        }`}
                    >
                        <Flag className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>

            {tags?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                    {tags.map((t) => (
                        <span
                            key={t}
                            className="flex items-center gap-1 rounded-full bg-sunset/8 px-2.5 py-0.5 text-[11px] font-medium text-sunset"
                        >
                            <Tag className="h-2.5 w-2.5" />#{t}
                        </span>
                    ))}
                </div>
            )}

            {/* Footer & Controls */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-plum/5 pt-3 text-[11px] text-plum/50">
                <div className="flex flex-wrap items-center gap-3">
                    <button
                        type="button"
                        onClick={handleToggleExpand}
                        className="inline-flex items-center gap-1 font-semibold text-sunset hover:underline"
                    >
                        <MessageSquare className="h-3.5 w-3.5" />
                        {replies ?? 0} {replies === 1 ? "reply" : "replies"}
                        {expanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                        )}
                    </button>
                    <span>·</span>
                    <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(createdAt).toLocaleDateString()}
                    </span>
                </div>

                {canModerate && (
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={handleToggleHighlight}
                            className="inline-flex items-center gap-1 rounded-lg border border-plum/10 px-2 py-1 text-[11px] font-medium text-plum/70 hover:border-sunset/40 hover:text-sunset"
                        >
                            <Pin className="h-3 w-3" />
                            {highlighted ? "Unpin" : "Pin"}
                        </button>
                        <button
                            type="button"
                            onClick={handleToggleExpertAdvice}
                            className="inline-flex items-center gap-1 rounded-lg border border-plum/10 px-2 py-1 text-[11px] font-medium text-plum/70 hover:border-amber-400 hover:text-amber-700"
                        >
                            <Sparkles className="h-3 w-3" />
                            {expertAdvice ? "Unmark Advice" : "Expert Advice"}
                        </button>
                        <button
                            type="button"
                            onClick={handleToggleLock}
                            className="inline-flex items-center gap-1 rounded-lg border border-plum/10 px-2 py-1 text-[11px] font-medium text-plum/70 hover:border-burgundy/40 hover:text-burgundy"
                        >
                            {locked ? (
                                <>
                                    <Unlock className="h-3 w-3" /> Unlock
                                </>
                            ) : (
                                <>
                                    <Lock className="h-3 w-3" /> Lock
                                </>
                            )}
                        </button>
                    </div>
                )}
            </div>

            {cardError && (
                <p className="mt-2 rounded-lg bg-burgundy/10 px-3 py-1.5 text-xs text-burgundy">
                    {cardError}
                </p>
            )}

            {/* Threaded Replies Drawer */}
            {expanded && (
                <div className="mt-4 space-y-3 border-t border-plum/10 pt-4">
                    {locked ? (
                        <div className="flex items-center gap-2 rounded-xl bg-plum/6 px-3.5 py-2.5 text-xs font-medium text-plum/70">
                            <Lock className="h-4 w-4 text-plum/50" />
                            This discussion is locked. New replies are disabled.
                        </div>
                    ) : (
                        <form onSubmit={handleAddRootComment} className="space-y-2">
                            <textarea
                                rows={2}
                                value={newComment}
                                onChange={(e) => setNewComment(e.target.value)}
                                placeholder="Share your response, suggestion, or advice..."
                                className="w-full resize-none rounded-xl border border-plum/12 bg-ivory/40 px-3.5 py-2.5 text-xs text-plum outline-none focus:border-sunset"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-4">
                                    <label className="flex items-center gap-1.5 text-xs text-plum/70">
                                        <input
                                            type="checkbox"
                                            checked={newSuggestion}
                                            onChange={(e) => setNewSuggestion(e.target.checked)}
                                            className="accent-sunset"
                                        />
                                        Tag as Suggestion
                                    </label>
                                    <label className="flex items-center gap-1.5 text-xs text-plum/70">
                                        <input
                                            type="checkbox"
                                            checked={newExpertAdvice}
                                            onChange={(e) => setNewExpertAdvice(e.target.checked)}
                                            className="accent-sunset"
                                        />
                                        Tag as Expert Advice
                                    </label>
                                </div>
                                <button
                                    type="submit"
                                    disabled={!newComment.trim() || postingComment}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-sunset px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-40"
                                >
                                    <Send className="h-3.5 w-3.5" />
                                    {postingComment ? "Posting..." : "Reply"}
                                </button>
                            </div>
                        </form>
                    )}

                    {loadingComments ? (
                        <p className="py-3 text-center text-xs text-plum/40">
                            Loading threaded replies...
                        </p>
                    ) : comments.length === 0 ? (
                        <p className="py-3 text-center text-xs text-plum/40">
                            No replies yet. Start the thread above!
                        </p>
                    ) : (
                        <div className="space-y-2.5">
                            {comments.map((comment) => (
                                <CommentNode
                                    key={comment.commentId}
                                    comment={comment}
                                    discussionId={id}
                                    isLocked={locked}
                                    canModerate={canModerate}
                                    onRefresh={loadComments}
                                    onReportComment={(targetComment) =>
                                        setReportTarget({
                                            targetType: "DISCUSSION_COMMENT",
                                            targetId: targetComment.commentId,
                                            targetLabel: `Comment by ${
                                                targetComment.userFullName || "Member"
                                            }`,
                                        })
                                    }
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default function Discuss() {
    const { user } = useAuth();
    const [discussions, setDiscussions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState("All");
    const [typeFilter, setTypeFilter] = useState("ALL");

    const loadDiscussions = useCallback(() => {
        discussionApi
            .getAll()
            .then(({ data }) => setDiscussions(Array.isArray(data) ? data : []))
            .catch(() => {})
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        loadDiscussions();
    }, [loadDiscussions]);

    const categories = ["All", ...new Set(discussions.map((d) => d.category))];
    const filtered = discussions.filter((d) => {
        const matchCategory = filter === "All" || d.category === filter;
        const matchType =
            typeFilter === "ALL" ||
            String(d.discussionType || "DISCUSSION").toUpperCase() === typeFilter;
        return matchCategory && matchType;
    });

    return (
        <div className="space-y-6 pb-10">
            <div className="flex items-center justify-between">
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

            {discussions.length === 0 ? (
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
                        {categories.length > 2 && (
                            <div className="flex flex-wrap gap-2">
                                {categories.map((cat) => (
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

                    <div className="space-y-4">
                        {filtered.map((d) => (
                            <DiscussionCard
                                key={d.id}
                                discussion={d}
                                currentUser={user}
                                onUpdated={loadDiscussions}
                            />
                        ))}
                    </div>

                    {filtered.length === 0 && (
                        <p className="py-10 text-center text-sm text-plum/40">
                            No discussions match these filters.
                        </p>
                    )}
                </>
            )}
        </div>
    );
}