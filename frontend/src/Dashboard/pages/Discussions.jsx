import { useEffect, useMemo, useState } from "react";
import { Flag, MessageCircle, Send, Trash2 } from "lucide-react";
import { useAuth } from "../../auth/useAuth.js";
import { getCurrentUser } from "../../services/authApi.js";
import {
  createDiscussionComment,
  deleteDiscussionComment,
  listDecisionBoards,
  listDiscussionComments,
  reportDiscussionComment,
} from "../../services/decisionApi.js";

function Discussions() {
  const { token } = useAuth();
  const [boards, setBoards] = useState([]);
  const [selectedBoardId, setSelectedBoardId] = useState("");
  const [userId, setUserId] = useState(null);
  const [comments, setComments] = useState([]);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState(null);
  const [loadingBoards, setLoadingBoards] = useState(true);
  const [loadingComments, setLoadingComments] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [reportingComment, setReportingComment] = useState(null);
  const [reportReason, setReportReason] = useState("SPAM");
  const [reportDetails, setReportDetails] = useState("");
  const [reportError, setReportError] = useState("");
  const [reportSuccess, setReportSuccess] = useState("");
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([listDecisionBoards(token), getCurrentUser(token)])
      .then(([items, profile]) => {
        if (active) {
          setBoards(items);
          setUserId(profile.id);
          setSelectedBoardId((current) => current || String(items[0]?.id ?? ""));
          if (items.length) setLoadingComments(true);
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoadingBoards(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!selectedBoardId) {
      return undefined;
    }

    let active = true;
    listDiscussionComments(token, selectedBoardId)
      .then((items) => {
        if (active) {
          setComments(items);
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoadingComments(false);
      });

    return () => {
      active = false;
    };
  }, [token, selectedBoardId]);

  const selectedBoard = useMemo(
    () => boards.find((board) => String(board.id) === selectedBoardId),
    [boards, selectedBoardId],
  );

  async function handleSubmit(event) {
    event.preventDefault();
    if (!draft.trim() || !selectedBoardId) return;

    setSubmitting(true);
    setError("");
    try {
      const created = await createDiscussionComment(token, selectedBoardId, {
        text: draft.trim(),
        parentCommentId: replyTo?.id ?? null,
      });
      setComments((current) => [...current, created]);
      setDraft("");
      setReplyTo(null);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(comment) {
    if (!window.confirm("Delete this comment and its replies?")) return;
    setError("");
    try {
      await deleteDiscussionComment(token, selectedBoardId, comment.id);
      setComments((current) => {
        const deletedIds = new Set([comment.id]);
        let changed = true;
        while (changed) {
          changed = false;
          current.forEach((item) => {
            if (deletedIds.has(item.parentCommentId) && !deletedIds.has(item.id)) {
              deletedIds.add(item.id);
              changed = true;
            }
          });
        }
        return current.filter((item) => !deletedIds.has(item.id));
      });
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function handleReport(event) {
    event.preventDefault();
    if (!reportingComment) return;

    setSubmittingReport(true);
    setReportError("");
    try {
      await reportDiscussionComment(token, reportingComment.id, {
        reason: reportReason,
        details: reportDetails.trim() || null,
      });
      setReportSuccess("Thanks. Your report has been sent to the moderation team.");
      setReportingComment(null);
      setReportDetails("");
      setReportReason("SPAM");
    } catch (requestError) {
      setReportError(requestError.message);
    } finally {
      setSubmittingReport(false);
    }
  }

  function renderComment(comment, depth = 0) {
    const canDelete = comment.userId === userId || selectedBoard?.ownerId === userId;
    const replies = comments.filter((item) => item.parentCommentId === comment.id);
    return (
      <article
        key={comment.id}
        className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${
          depth ? "ml-6 sm:ml-10" : ""
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-semibold text-slate-900">{comment.authorName}</p>
            <time className="text-xs text-slate-500">
              {new Date(comment.createdAt).toLocaleString()}
            </time>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setReplyTo(comment)}
              className="text-sm font-medium text-violet-700 hover:text-violet-900"
            >
              Reply
            </button>
            {canDelete && (
              <button
                type="button"
                aria-label={`Delete comment by ${comment.authorName}`}
                onClick={() => handleDelete(comment)}
                className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 size={16} />
              </button>
            )}
            {comment.userId !== userId && (
              <button
                type="button"
                onClick={() => {
                  setReportError("");
                  setReportSuccess("");
                  setReportingComment(comment);
                }}
                aria-label={`Report comment by ${comment.authorName}`}
                title="Report comment"
                className="rounded-lg p-2 text-slate-400 hover:bg-amber-50 hover:text-amber-700"
              >
                <Flag size={16} />
              </button>
            )}
          </div>
        </div>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">
          {comment.text}
        </p>
        {replies.length > 0 && (
          <div className="mt-4 space-y-3">
            {replies.map((reply) => renderComment(reply, depth + 1))}
          </div>
        )}
      </article>
    );
  }

  const topLevelComments = comments.filter((comment) => !comment.parentCommentId);

  return (
    <section className="min-h-full space-y-7 pb-8">
      <div className="dh-section-banner rounded-3xl p-7 text-white shadow-xl sm:p-9">
        <p className="text-sm font-medium">WORKSPACE / DISCUSSIONS</p>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Discussions</h1>
        <p className="mt-2 text-sm">
          Share ideas and reply to comments on decision boards.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}
      {reportSuccess && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {reportSuccess}
        </p>
      )}

      {loadingBoards ? (
        <p className="rounded-2xl bg-white p-8 text-center text-slate-500">Loading decision boards...</p>
      ) : boards.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">
          <MessageCircle size={40} className="mx-auto text-violet-600" />
          <h2 className="mt-4 text-xl font-bold text-slate-900">No decision boards yet</h2>
          <p className="mt-2 text-sm text-slate-500">Create a board before starting a discussion.</p>
        </div>
      ) : (
        <>
          <label className="block text-sm font-medium text-slate-700">
            Decision board
            <select
              value={selectedBoardId}
              onChange={(event) => {
                setSelectedBoardId(event.target.value);
                setLoadingComments(true);
                setReplyTo(null);
              }}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"
            >
              {boards.map((board) => (
                <option key={board.id} value={board.id}>{board.title}</option>
              ))}
            </select>
          </label>

          <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            {replyTo && (
              <div className="mb-3 flex items-center justify-between rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-800">
                <span>Replying to {replyTo.authorName}</span>
                <button type="button" onClick={() => setReplyTo(null)}>Cancel reply</button>
              </div>
            )}
            <label className="block text-sm font-medium text-slate-700" htmlFor="discussion-comment">
              Add to the discussion
            </label>
            <textarea
              id="discussion-comment"
              required
              maxLength={5000}
              rows={3}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Share a thought or question..."
              className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
            />
            <div className="mt-3 flex justify-end">
              <button
                type="submit"
                disabled={submitting || !draft.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 font-semibold text-white disabled:opacity-50"
              >
                <Send size={16} />
                {submitting ? "Posting..." : replyTo ? "Post reply" : "Post comment"}
              </button>
            </div>
          </form>

          <div className="space-y-4">
            <h2 className="text-xl font-bold text-slate-900">
              {selectedBoard?.title} discussion
            </h2>
            {loadingComments ? (
              <p className="rounded-2xl bg-white p-8 text-center text-slate-500">Loading comments...</p>
            ) : topLevelComments.length ? (
              topLevelComments.map((comment) => renderComment(comment))
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No comments yet. Start the discussion.
              </div>
            )}
          </div>
        </>
      )}

      {reportingComment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !submittingReport) {
              setReportingComment(null);
            }
          }}
        >
          <form
            aria-labelledby="report-comment-title"
            aria-modal="true"
            onSubmit={handleReport}
            role="dialog"
            className="w-full max-w-lg space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 id="report-comment-title" className="text-xl font-bold text-slate-900">
                Report comment
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Reports are reviewed by the DecisionHub moderation team.
              </p>
            </div>
            <blockquote className="max-h-28 overflow-y-auto rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
              {reportingComment.text}
            </blockquote>
            {reportError && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {reportError}
              </p>
            )}
            <label className="block text-sm font-medium text-slate-700">
              Reason
              <select
                required
                value={reportReason}
                onChange={(event) => setReportReason(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"
              >
                <option value="SPAM">Spam</option>
                <option value="HARASSMENT">Harassment or bullying</option>
                <option value="INAPPROPRIATE_CONTENT">Inappropriate content</option>
                <option value="MISINFORMATION">Misinformation</option>
                <option value="OTHER">Other</option>
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Additional details (optional)
              <textarea
                maxLength={1000}
                rows={3}
                value={reportDetails}
                onChange={(event) => setReportDetails(event.target.value)}
                placeholder="Add context to help the moderators review this report."
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
              />
            </label>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={submittingReport}
                onClick={() => setReportingComment(null)}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReport}
                className="rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {submittingReport ? "Sending..." : "Submit report"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

export default Discussions;
