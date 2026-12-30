import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  CornerDownRight,
  Lightbulb,
  MessageSquare,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import commentsApi from "../../api/comments";
import useAuth from "../../hooks/useAuth";
import {
  COMMENT_KINDS,
  countByKind,
  decodeComment,
  encodeComment,
  filterByKind,
} from "../../utils/commentKinds";
import { timeAgo } from "../../utils/chartData";
import ReportButton from "../reports/ReportButton";
import Alert from "../common/Alert";
import Button from "../common/Button";
import Spinner from "../common/Spinner";

const MAX_INDENT_DEPTH = 4;
const EXPERT_ROLES = ["communityModerator", "administrator"];

const KIND_STYLE = {
  COMMENT: {
    icon: MessageSquare,
    badge: "bg-slate-100 text-slate-700",
    accent: "border-brand-100",
  },
  SUGGESTION: {
    icon: Lightbulb,
    badge: "bg-marigold-100 text-marigold-600",
    accent: "border-marigold-300",
  },
  ADVICE: {
    icon: Sparkles,
    badge: "bg-brand-100 text-brand-800",
    accent: "border-brand-300",
  },
  EXPERT: {
    icon: ShieldCheck,
    badge: "bg-brand-100 text-brand-800",
    accent: "border-brand-300",
  },
};

const KindBadge = ({ kind }) => {
  if (kind === "COMMENT") return null;
  const { icon: Icon, badge } = KIND_STYLE[kind];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${badge}`}
    >
      <Icon size={12} /> {COMMENT_KINDS[kind].label}
    </span>
  );
};

const countReplies = (comment) =>
  (comment.replies || []).reduce(
    (sum, reply) => sum + 1 + countReplies(reply),
    0,
  );

const CommentItem = ({ comment, depth, onReply, reportable, boardOwnerId }) => {
  const { user } = useAuth();
  const isOwn = String(comment.authorId) === String(user?.id);
  const canReport = reportable && !isOwn;
  const { kind, text } = decodeComment(comment.content);
  const replies = comment.replies || [];
  const replyCount = countReplies(comment);
  const [replying, setReplying] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const submitReply = async (event) => {
    event.preventDefault();
    setError("");
    if (!content.trim()) {
      setError("Write a reply before submitting.");
      return;
    }
    setSubmitting(true);
    try {
      await onReply(content.trim(), comment.id);
      setContent("");
      setReplying(false);
      setCollapsed(false);
    } catch (replyError) {
      setError(replyError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <li id={`comment-${comment.id}`}>
      <div
        className={`border-l-2 pl-4 ${KIND_STYLE[kind].accent} ${kind === "EXPERT" ? "rounded-r-lg bg-brand-50/50 py-2 pr-3" : ""}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold">
            {comment.authorName || "DecisionHub member"}
          </p>
          {isOwn && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-ink/60">
              You
            </span>
          )}
          {boardOwnerId &&
            String(comment.authorId) === String(boardOwnerId) && (
              <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-800">
                Board owner
              </span>
            )}
          <KindBadge kind={kind} />
        </div>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink/80">
          {text}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink/50">
          <time
            dateTime={comment.createdAt}
            title={new Date(comment.createdAt).toLocaleString()}
          >
            {timeAgo(comment.createdAt)}
          </time>
          <button
            type="button"
            className="inline-flex items-center gap-1 font-semibold text-brand-800 hover:underline"
            aria-expanded={replying}
            onClick={() => setReplying((value) => !value)}
          >
            <CornerDownRight size={12} /> {replying ? "Cancel reply" : "Reply"}
          </button>
          {replyCount > 0 && (
            <button
              type="button"
              className="inline-flex items-center gap-1 font-semibold text-ink/60 hover:text-ink"
              aria-expanded={!collapsed}
              onClick={() => setCollapsed((value) => !value)}
            >
              {collapsed ? (
                <ChevronRight size={12} />
              ) : (
                <ChevronDown size={12} />
              )}
              {collapsed
                ? `Show ${replyCount} ${replyCount === 1 ? "reply" : "replies"}`
                : "Hide replies"}
            </button>
          )}
          {canReport && (
            <ReportButton targetType="COMMENT" targetId={comment.id} />
          )}
        </div>
        {error && (
          <div className="mt-3">
            <Alert type="error">{error}</Alert>
          </div>
        )}
        {replying && (
          <form onSubmit={submitReply} className="mt-3 space-y-2">
            <label htmlFor={`reply-${comment.id}`} className="sr-only">
              Reply to {comment.authorName || "comment"}
            </label>
            <textarea
              id={`reply-${comment.id}`}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              maxLength={3000}
              rows={2}
              className="w-full rounded-lg border border-brand-900/20 bg-white px-3 py-2 text-sm"
              required
            />
            <Button type="submit" size="sm" loading={submitting}>
              Post reply
            </Button>
          </form>
        )}
      </div>
      {replies.length > 0 && !collapsed && (
        <ul
          className={`mt-4 space-y-4 ${depth < MAX_INDENT_DEPTH ? "ml-4 sm:ml-6" : ""}`}
        >
          {replies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              depth={depth + 1}
              onReply={onReply}
              reportable={reportable}
              boardOwnerId={boardOwnerId}
            />
          ))}
        </ul>
      )}
    </li>
  );
};

/**
 * Board discussion: comments, suggestions, advice and expert recommendations, with nested replies.
 * `reportable` shows the Report link; pass true only for public boards (the only content moderators can see).
 * `boardOwnerId` (optional) marks the board owner's replies.
 */
const CommentsSection = ({ boardId, reportable = false, boardOwnerId }) => {
  const { role } = useAuth();
  const canRecommend = EXPERT_ROLES.includes(role);
  const kinds = useMemo(
    () =>
      Object.keys(COMMENT_KINDS).filter(
        (kind) => kind !== "EXPERT" || canRecommend,
      ),
    [canRecommend],
  );
  const [comments, setComments] = useState([]);
  const [kind, setKind] = useState("COMMENT");
  const [filter, setFilter] = useState("ALL");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadComments = useCallback(async () => {
    setError("");
    setComments(await commentsApi.list(boardId));
  }, [boardId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    commentsApi
      .list(boardId)
      .then((data) => {
        if (active) setComments(data);
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [boardId]);

  const counts = useMemo(() => countByKind(comments), [comments]);
  // Tab counts are for top-level posts, which is what each tab lists.
  const tabCounts = useMemo(
    () =>
      Object.fromEntries(
        ["ALL", ...Object.keys(COMMENT_KINDS)].map((id) => [
          id,
          filterByKind(comments, id).length,
        ]),
      ),
    [comments],
  );
  const visible = useMemo(
    () => filterByKind(comments, filter),
    [comments, filter],
  );

  // Replies are plain comments; the kind only applies to the top-level post.
  const postReply = async (text, parentId) => {
    await commentsApi.create(boardId, { content: text, parentId });
    await loadComments();
  };

  const submitComment = async (event) => {
    event.preventDefault();
    setError("");
    if (!content.trim()) {
      setError(
        `Write your ${COMMENT_KINDS[kind].label.toLowerCase()} before submitting.`,
      );
      return;
    }
    setSubmitting(true);
    try {
      await commentsApi.create(boardId, {
        content: encodeComment(kind, content),
      });
      setContent("");
      setKind("COMMENT");
      await loadComments();
    } catch (postError) {
      setError(postError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const filters = [
    { id: "ALL", label: "All" },
    ...Object.entries(COMMENT_KINDS)
      .filter(([id]) => id !== "EXPERT" || canRecommend || tabCounts.EXPERT > 0)
      .map(([id, value]) => ({
        id,
        label: id === "EXPERT" ? "Expert" : value.label,
      })),
  ];

  return (
    <section
      id="comments"
      className="rounded-xl border border-brand-900/10 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-bold">Discussion</h2>
        <p className="text-sm text-ink/55">
          {counts.ALL} {counts.ALL === 1 ? "contribution" : "contributions"}
        </p>
      </div>

      <form onSubmit={submitComment} className="mt-4 space-y-3">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">
            What would you like to add?
          </legend>
          <div className="flex flex-wrap gap-2">
            {kinds.map((item) => (
              <label
                key={item}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold ${kind === item ? "border-brand-700 bg-brand-800 text-white" : "border-slate-200 bg-white text-ink/70 hover:bg-slate-50"}`}
              >
                <input
                  type="radio"
                  name={`comment-kind-${boardId}`}
                  value={item}
                  checked={kind === item}
                  onChange={() => setKind(item)}
                  className="sr-only"
                />
                {COMMENT_KINDS[item].label}
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink/55">{COMMENT_KINDS[kind].hint}</p>
        </fieldset>
        <label htmlFor={`comment-${boardId}`} className="sr-only">
          Your {COMMENT_KINDS[kind].label.toLowerCase()}
        </label>
        <textarea
          id={`comment-${boardId}`}
          value={content}
          onChange={(event) => setContent(event.target.value)}
          maxLength={3000 - COMMENT_KINDS[kind].prefix.length}
          rows={3}
          className="w-full rounded-lg border border-brand-900/20 bg-white px-3 py-2 text-sm"
          required
        />
        <div className="flex items-center justify-between gap-3">
          <Button type="submit" loading={submitting}>
            Post {COMMENT_KINDS[kind].label.toLowerCase()}
          </Button>
          <span className="text-xs text-ink/45">
            {content.length}/{3000 - COMMENT_KINDS[kind].prefix.length}
          </span>
        </div>
      </form>

      {error && (
        <div className="mt-4">
          <Alert type="error">{error}</Alert>
        </div>
      )}

      {!loading && comments.length > 0 && (
        <div
          className="mt-6 flex gap-2 overflow-x-auto border-b border-slate-200 pb-3"
          role="tablist"
          aria-label="Filter discussion"
        >
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${filter === item.id ? "bg-brand-800 text-white" : "bg-slate-100 text-ink/65 hover:bg-slate-200"}`}
            >
              {item.label}{" "}
              <span className="opacity-70">{tabCounts[item.id]}</span>
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-6">
          <Spinner className="text-brand-700" />
        </div>
      ) : visible.length ? (
        <ul className="mt-5 space-y-5">
          {visible.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              depth={0}
              onReply={postReply}
              reportable={reportable}
              boardOwnerId={boardOwnerId}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-sm text-ink/55">
          {comments.length
            ? "Nothing of this kind yet."
            : "No comments yet. Start the discussion."}
        </p>
      )}
    </section>
  );
};

export default CommentsSection;
