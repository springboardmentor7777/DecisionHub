import { useCallback, useState } from "react";
import {
    Clock,
    CornerDownRight,
    Edit3,
    Eye,
    EyeOff,
    Flag,
    Lightbulb,
    Lock,
    MessageSquare,
    ChevronDown,
    ChevronUp,
    Pin,
    Send,
    Sparkles,
    Tag,
    Trash2,
    Unlock,
    Users,
} from "lucide-react";
import { discussionApi, reportApi } from "../../api/domain";
import ReportModal from "../ReportModal";
import MentionCommentBox from "./MentionCommentBox";
import {
    canModerateDiscussion,
    isCommentAuthor,
    isDiscussionAuthor,
} from "../../utils/moderation";

const CATEGORIES = ["Tech", "Social", "Work", "Lifestyle", "Education", "Finance", "Health", "Other"];

const DISCUSSION_TYPES = [
    { value: "DISCUSSION", label: "Discussion" },
    { value: "ADVICE", label: "Advice" },
    { value: "SUGGESTION", label: "Suggestion" },
];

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
    currentUser,
    reportedCommentIds,
    depth = 0,
    onRefresh,
    onDiscussionUpdated,
    onReportComment,
}) {
    const [replying, setReplying] = useState(false);
    const [replyText, setReplyText] = useState("");
    const [replySuggestion, setReplySuggestion] = useState(false);
    const [replyExpertAdvice, setReplyExpertAdvice] = useState(false);
    const [replyMentions, setReplyMentions] = useState([]);

    const [editing, setEditing] = useState(false);
    const [editText, setEditText] = useState(comment.commentText || "");
    const [editSuggestion, setEditSuggestion] = useState(Boolean(comment.suggestion));
    const [editExpertAdvice, setEditExpertAdvice] = useState(Boolean(comment.expertAdvice));
    const [editMentions, setEditMentions] = useState(
        Array.isArray(comment.mentions) ? comment.mentions : []
    );

    const [submitting, setSubmitting] = useState(false);
    const [actionError, setActionError] = useState("");

    const isOwner = isCommentAuthor(comment, currentUser);
    const canEdit = isOwner && !isLocked;
    const canDelete = canModerate || (isOwner && !isLocked);
    const isCommentFlagged = Boolean(reportedCommentIds?.has(Number(comment.commentId)));

    const startEditing = () => {
        setEditText(comment.commentText || "");
        setEditSuggestion(Boolean(comment.suggestion));
        setEditExpertAdvice(Boolean(comment.expertAdvice));
        setEditMentions(Array.isArray(comment.mentions) ? comment.mentions : []);
        setActionError("");
        setEditing(true);
        setReplying(false);
    };

    const handleEditSubmit = async (e) => {
        e.preventDefault();
        if (!editText.trim() || submitting) return;
        setSubmitting(true);
        setActionError("");
        try {
            await discussionApi.updateComment(discussionId, comment.commentId, {
                commentText: editText.trim(),
                suggestion: editSuggestion,
                expertAdvice: editExpertAdvice,
                mentionedUserIds: editMentions.map((m) => m.userId),
            });
            setEditing(false);
            await onRefresh();
        } catch (err) {
            setActionError(err.response?.data?.message || "Could not update comment.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteComment = async () => {
        if (submitting) return;
        if (!window.confirm("Delete this comment? Any nested replies under it will also be removed.")) {
            return;
        }
        setSubmitting(true);
        setActionError("");
        try {
            await discussionApi.deleteComment(discussionId, comment.commentId);
            await onRefresh();
            if (onDiscussionUpdated) onDiscussionUpdated();
        } catch (err) {
            setActionError(err.response?.data?.message || "Could not delete comment.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleHideComment = async () => {
        if (submitting) return;
        setSubmitting(true);
        setActionError("");
        try {
            if (comment.hidden) {
                await reportApi.restoreContent("DISCUSSION_COMMENT", comment.commentId);
            } else {
                await reportApi.hideContent("DISCUSSION_COMMENT", comment.commentId);
            }
            await onRefresh();
            if (onDiscussionUpdated) onDiscussionUpdated();
        } catch (err) {
            setActionError(err.response?.data?.message || "Could not update comment visibility.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleReplySubmit = async (e) => {
        e.preventDefault();
        if (!replyText.trim() || submitting) return;
        setSubmitting(true);
        setActionError("");
        try {
            await discussionApi.addComment(discussionId, {
                commentText: replyText.trim(),
                parentId: comment.commentId,
                suggestion: replySuggestion,
                expertAdvice: replyExpertAdvice,
                mentionedUserIds: replyMentions.map((m) => m.userId),
            });
            setReplyText("");
            setReplySuggestion(false);
            setReplyExpertAdvice(false);
            setReplyMentions([]);
            setReplying(false);
            await onRefresh();
            if (onDiscussionUpdated) onDiscussionUpdated();
        } catch (err) {
            setActionError(err.response?.data?.message || "Could not post reply.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleHighlight = async () => {
        setActionError("");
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
        setActionError("");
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
                    comment.hidden
                        ? "border-burgundy/25 bg-burgundy/5"
                        : comment.highlighted
                          ? "border-sunset/40 bg-sunset/5"
                          : "border-plum/8 bg-ivory/50"
                }`}
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-plum">
                            {comment.userFullName || comment.userEmail || "Member"}
                        </span>
                        {comment.hidden && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-burgundy/15 px-2 py-0.5 text-[10px] font-bold text-burgundy">
                                <EyeOff className="h-2.5 w-2.5" /> Hidden
                            </span>
                        )}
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
                        {comment.updatedAt && comment.updatedAt !== comment.createdAt
                            ? " (edited)"
                            : ""}
                    </span>
                </div>

                {editing ? (
                    <form onSubmit={handleEditSubmit} className="mt-2.5 space-y-2">
                        <MentionCommentBox
                            discussionId={discussionId}
                            value={editText}
                            onChange={setEditText}
                            selectedMentions={editMentions}
                            onMentionsChange={setEditMentions}
                            placeholder="Edit your comment... (type @ to tag)"
                            textareaClassName="w-full resize-none rounded-lg border border-plum/15 bg-white px-3 py-2 text-xs text-plum outline-none focus:border-sunset"
                            compactPicker
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-3">
                                <label className="flex items-center gap-1 text-[11px] text-plum/70">
                                    <input
                                        type="checkbox"
                                        checked={editSuggestion}
                                        onChange={(e) => setEditSuggestion(e.target.checked)}
                                        className="accent-sunset"
                                    />
                                    Suggestion
                                </label>
                                <label className="flex items-center gap-1 text-[11px] text-plum/70">
                                    <input
                                        type="checkbox"
                                        checked={editExpertAdvice}
                                        onChange={(e) => setEditExpertAdvice(e.target.checked)}
                                        className="accent-sunset"
                                    />
                                    Expert Advice
                                </label>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setEditing(false)}
                                    className="rounded-lg px-2.5 py-1 text-[11px] text-plum/60 hover:bg-plum/5"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={!editText.trim() || submitting}
                                    className="rounded-lg bg-plum px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-40"
                                >
                                    {submitting ? "Saving..." : "Save Changes"}
                                </button>
                            </div>
                        </div>
                    </form>
                ) : (
                    <>
                        <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-plum/85">
                            {comment.hidden && !canModerate
                                ? "[Hidden by moderator]"
                                : comment.commentText}
                        </p>

                        {Array.isArray(comment.mentions) && comment.mentions.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                                {comment.mentions.map((m) => (
                                    <span
                                        key={m.userId}
                                        className="inline-flex items-center gap-1 rounded-full bg-sunset/10 px-2 py-0.5 text-[10px] font-semibold text-sunset"
                                    >
                                        @{m.fullName || `User #${m.userId}`}
                                    </span>
                                ))}
                            </div>
                        )}
                    </>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-plum/50">
                    {!isLocked && !comment.hidden && (
                        <button
                            type="button"
                            onClick={() => {
                                setReplying((v) => !v);
                                setEditing(false);
                            }}
                            className="inline-flex items-center gap-1 font-semibold hover:text-sunset"
                        >
                            <CornerDownRight className="h-3 w-3" />
                            Reply
                        </button>
                    )}

                    {canEdit && !editing && (
                        <button
                            type="button"
                            onClick={startEditing}
                            className="inline-flex items-center gap-1 font-semibold hover:text-plum"
                        >
                            <Edit3 className="h-3 w-3" />
                            Edit
                        </button>
                    )}

                    {canDelete && (
                        <button
                            type="button"
                            onClick={handleDeleteComment}
                            disabled={submitting}
                            className="inline-flex items-center gap-1 font-semibold hover:text-burgundy disabled:opacity-40"
                        >
                            <Trash2 className="h-3 w-3" />
                            Delete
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

                            <button
                                type="button"
                                onClick={handleToggleHideComment}
                                disabled={submitting}
                                className="inline-flex items-center gap-1 font-semibold hover:text-burgundy disabled:opacity-40"
                            >
                                {comment.hidden ? (
                                    <>
                                        <Eye className="h-3 w-3" /> Restore
                                    </>
                                ) : (
                                    <>
                                        <EyeOff className="h-3 w-3" /> Hide
                                    </>
                                )}
                            </button>
                        </>
                    )}

                    <button
                        type="button"
                        disabled={isCommentFlagged}
                        onClick={() => !isCommentFlagged && onReportComment(comment)}
                        className={`inline-flex items-center gap-1 ${
                            isCommentFlagged
                                ? "cursor-default font-semibold text-burgundy"
                                : "hover:text-burgundy"
                        }`}
                    >
                        <Flag className="h-3 w-3" />
                        {isCommentFlagged ? "Reported" : "Report"}
                    </button>
                </div>

                {actionError && (
                    <p className="mt-1.5 text-[11px] text-burgundy">{actionError}</p>
                )}

                {replying && !isLocked && (
                    <form onSubmit={handleReplySubmit} className="mt-2.5 space-y-2 border-t border-plum/8 pt-2.5">
                        <MentionCommentBox
                            discussionId={discussionId}
                            value={replyText}
                            onChange={setReplyText}
                            selectedMentions={replyMentions}
                            onMentionsChange={setReplyMentions}
                            placeholder="Write a threaded reply... (type @ to tag)"
                            textareaClassName="w-full resize-none rounded-lg border border-plum/15 bg-white px-3 py-2 text-xs text-plum outline-none focus:border-sunset"
                            compactPicker
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-3">
                                <label className="flex items-center gap-1 text-[11px] text-plum/70">
                                    <input
                                        type="checkbox"
                                        checked={replySuggestion}
                                        onChange={(e) => setReplySuggestion(e.target.checked)}
                                        className="accent-sunset"
                                    />
                                    Suggestion
                                </label>
                                <label className="flex items-center gap-1 text-[11px] text-plum/70">
                                    <input
                                        type="checkbox"
                                        checked={replyExpertAdvice}
                                        onChange={(e) => setReplyExpertAdvice(e.target.checked)}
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
                            currentUser={currentUser}
                            reportedCommentIds={reportedCommentIds}
                            depth={depth + 1}
                            onRefresh={onRefresh}
                            onDiscussionUpdated={onDiscussionUpdated}
                            onReportComment={onReportComment}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

export default function DiscussionCard({
    discussion,
    currentUser,
    moderatedCommunityIds,
    communityNameById,
    reportedDiscussionIds,
    reportedCommentIds,
    onMarkReported,
    onUpdated,
    defaultExpanded = false,
}) {
    const {
        id,
        title,
        body,
        category,
        tags,
        replies,
        createdAt,
        createdByEmail,
        communityId,
        discussionType,
        locked,
        highlighted,
        expertAdvice,
        hidden,
    } = discussion;

    const [reportTarget, setReportTarget] = useState(null);
    const [expanded, setExpanded] = useState(defaultExpanded);
    const [comments, setComments] = useState([]);
    const [loadingComments, setLoadingComments] = useState(false);

    const [newComment, setNewComment] = useState("");
    const [newSuggestion, setNewSuggestion] = useState(false);
    const [newExpertAdvice, setNewExpertAdvice] = useState(false);
    const [newMentions, setNewMentions] = useState([]);
    const [postingComment, setPostingComment] = useState(false);

    const [editingDiscussion, setEditingDiscussion] = useState(false);
    const [editForm, setEditForm] = useState({
        title: title || "",
        body: body || "",
        category: category || "Other",
        discussionType: discussionType || "DISCUSSION",
        tagsText: Array.isArray(tags) ? tags.join(", ") : "",
    });
    const [savingDiscussion, setSavingDiscussion] = useState(false);
    const [cardError, setCardError] = useState("");

    const isAuthor = isDiscussionAuthor(discussion, currentUser);
    const canModerate = canModerateDiscussion(discussion, currentUser, moderatedCommunityIds);
    const canEditDiscussion = (isAuthor || canModerate) && !locked;
    const canDeleteDiscussion = canModerate || (isAuthor && !locked);
    const isFlagged = Boolean(reportedDiscussionIds?.has(Number(id)));

    const communityLabel =
        communityId != null
            ? communityNameById?.[Number(communityId)] || `Community #${communityId}`
            : null;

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
                mentionedUserIds: newMentions.map((m) => m.userId),
            });
            setNewComment("");
            setNewSuggestion(false);
            setNewExpertAdvice(false);
            setNewMentions([]);
            await loadComments();
            if (onUpdated) onUpdated();
        } catch (err) {
            setCardError(err.response?.data?.message || "Failed to post reply.");
        } finally {
            setPostingComment(false);
        }
    };

    const handleSaveDiscussionEdit = async (e) => {
        e.preventDefault();
        if (!editForm.title.trim() || !editForm.body.trim() || savingDiscussion) return;
        setSavingDiscussion(true);
        setCardError("");
        try {
            const parsedTags = editForm.tagsText
                .split(",")
                .map((t) => t.trim().toLowerCase())
                .filter(Boolean)
                .slice(0, 5);
            await discussionApi.update(id, {
                title: editForm.title.trim(),
                body: editForm.body.trim(),
                category: editForm.category,
                discussionType: editForm.discussionType,
                tags: parsedTags,
            });
            setEditingDiscussion(false);
            if (onUpdated) onUpdated();
        } catch (err) {
            setCardError(err.response?.data?.message || "Could not update discussion.");
        } finally {
            setSavingDiscussion(false);
        }
    };

    const handleDeleteDiscussion = async () => {
        if (!window.confirm(`Delete discussion "${title}"? This cannot be undone.`)) {
            return;
        }
        setCardError("");
        try {
            await discussionApi.delete(id);
            if (onUpdated) onUpdated();
        } catch (err) {
            setCardError(err.response?.data?.message || "Could not delete discussion.");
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

    const handleToggleHidden = async () => {
        setCardError("");
        try {
            if (hidden) {
                await reportApi.restoreContent("DISCUSSION", id);
            } else {
                await reportApi.hideContent("DISCUSSION", id);
            }
            if (onUpdated) onUpdated();
        } catch (err) {
            setCardError(err.response?.data?.message || "Could not update visibility.");
        }
    };

    const typeMeta = TYPE_BADGES[String(discussionType || "").toUpperCase()];
    const TypeIcon = typeMeta?.icon;

    return (
        <div
            className={`rounded-2xl border bg-white p-5 shadow-sm transition-all ${
                hidden
                    ? "border-burgundy/30 bg-burgundy/2"
                    : highlighted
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
                    if (reportTarget && onMarkReported) {
                        onMarkReported(reportTarget.targetType, reportTarget.targetId);
                    }
                }}
            />

            {/* Status, Community & Type Badges */}
            <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
                {hidden && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-burgundy/15 px-2.5 py-0.5 text-[11px] font-bold text-burgundy">
                        <EyeOff className="h-3 w-3" /> Hidden
                    </span>
                )}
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
                {communityLabel && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-plum/6 px-2.5 py-0.5 text-[11px] font-semibold text-plum/70">
                        <Users className="h-3 w-3" /> {communityLabel}
                    </span>
                )}
            </div>

            {editingDiscussion ? (
                <form onSubmit={handleSaveDiscussionEdit} className="space-y-3 rounded-xl border border-plum/10 bg-ivory/40 p-4">
                    <input
                        type="text"
                        value={editForm.title}
                        onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                        maxLength={120}
                        placeholder="Discussion title"
                        className="w-full rounded-xl border border-plum/15 bg-white px-3 py-2 text-sm font-semibold text-plum outline-none focus:border-sunset"
                    />
                    <textarea
                        rows={3}
                        value={editForm.body}
                        onChange={(e) => setEditForm((p) => ({ ...p, body: e.target.value }))}
                        maxLength={1000}
                        placeholder="Discussion body"
                        className="w-full resize-none rounded-xl border border-plum/15 bg-white px-3 py-2 text-sm text-plum outline-none focus:border-sunset"
                    />
                    <div className="grid gap-2 sm:grid-cols-3">
                        <select
                            value={editForm.category}
                            onChange={(e) => setEditForm((p) => ({ ...p, category: e.target.value }))}
                            className="rounded-xl border border-plum/15 bg-white px-3 py-2 text-xs text-plum outline-none focus:border-sunset"
                        >
                            {CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>{cat}</option>
                            ))}
                        </select>
                        <select
                            value={editForm.discussionType}
                            onChange={(e) => setEditForm((p) => ({ ...p, discussionType: e.target.value }))}
                            className="rounded-xl border border-plum/15 bg-white px-3 py-2 text-xs text-plum outline-none focus:border-sunset"
                        >
                            {DISCUSSION_TYPES.map((t) => (
                                <option key={t.value} value={t.value}>{t.label}</option>
                            ))}
                        </select>
                        <input
                            type="text"
                            value={editForm.tagsText}
                            onChange={(e) => setEditForm((p) => ({ ...p, tagsText: e.target.value }))}
                            placeholder="Tags (comma-separated)"
                            className="rounded-xl border border-plum/15 bg-white px-3 py-2 text-xs text-plum outline-none focus:border-sunset"
                        />
                    </div>
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setEditingDiscussion(false)}
                            className="rounded-xl border border-plum/15 px-3 py-1.5 text-xs font-semibold text-plum/70 hover:bg-plum/5"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={!editForm.title.trim() || !editForm.body.trim() || savingDiscussion}
                            className="rounded-xl bg-plum px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
                        >
                            {savingDiscussion ? "Saving..." : "Save Discussion"}
                        </button>
                    </div>
                </form>
            ) : (
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                        <p className="font-semibold leading-snug text-plum">{title}</p>
                        {body && (
                            <p className="mt-1.5 whitespace-pre-wrap text-sm text-plum/60">{body}</p>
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
                            disabled={isFlagged}
                            onClick={() =>
                                !isFlagged &&
                                setReportTarget({
                                    targetType: "DISCUSSION",
                                    targetId: id,
                                    targetLabel: `Discussion: ${title}`,
                                })
                            }
                            title={isFlagged ? "Already reported" : "Report discussion"}
                            className={`inline-flex items-center gap-1 rounded-lg p-1.5 text-[11px] font-semibold transition ${
                                isFlagged
                                    ? "cursor-default text-burgundy"
                                    : "text-plum/30 hover:bg-burgundy/8 hover:text-burgundy"
                            }`}
                        >
                            <Flag className="h-3.5 w-3.5" />
                            {isFlagged && <span>Reported</span>}
                        </button>
                    </div>
                </div>
            )}

            {tags?.length > 0 && !editingDiscussion && (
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
                    {createdByEmail && (
                        <>
                            <span>·</span>
                            <span>{createdByEmail}</span>
                        </>
                    )}
                    <span>·</span>
                    <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {createdAt ? new Date(createdAt).toLocaleDateString() : "—"}
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {canEditDiscussion && !editingDiscussion && (
                        <button
                            type="button"
                            onClick={() => {
                                setEditForm({
                                    title: title || "",
                                    body: body || "",
                                    category: category || "Other",
                                    discussionType: discussionType || "DISCUSSION",
                                    tagsText: Array.isArray(tags) ? tags.join(", ") : "",
                                });
                                setEditingDiscussion(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-plum/10 px-2 py-1 text-[11px] font-medium text-plum/70 hover:border-plum/30 hover:text-plum"
                        >
                            <Edit3 className="h-3 w-3" />
                            Edit
                        </button>
                    )}

                    {canDeleteDiscussion && (
                        <button
                            type="button"
                            onClick={handleDeleteDiscussion}
                            className="inline-flex items-center gap-1 rounded-lg border border-plum/10 px-2 py-1 text-[11px] font-medium text-plum/70 hover:border-burgundy/40 hover:text-burgundy"
                        >
                            <Trash2 className="h-3 w-3" />
                            Delete
                        </button>
                    )}

                    {canModerate && (
                        <>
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
                            <button
                                type="button"
                                onClick={handleToggleHidden}
                                className="inline-flex items-center gap-1 rounded-lg border border-plum/10 px-2 py-1 text-[11px] font-medium text-plum/70 hover:border-burgundy/40 hover:text-burgundy"
                            >
                                {hidden ? (
                                    <>
                                        <Eye className="h-3 w-3" /> Restore
                                    </>
                                ) : (
                                    <>
                                        <EyeOff className="h-3 w-3" /> Hide
                                    </>
                                )}
                            </button>
                        </>
                    )}
                </div>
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
                            This discussion is locked. New replies and edits are disabled.
                        </div>
                    ) : (
                        <form onSubmit={handleAddRootComment} className="space-y-2">
                            <MentionCommentBox
                                discussionId={id}
                                value={newComment}
                                onChange={setNewComment}
                                selectedMentions={newMentions}
                                onMentionsChange={setNewMentions}
                                placeholder="Share your response, suggestion, or advice... (type @ to mention)"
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
                                    currentUser={currentUser}
                                    reportedCommentIds={reportedCommentIds}
                                    onRefresh={loadComments}
                                    onDiscussionUpdated={onUpdated}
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
