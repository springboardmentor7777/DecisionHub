
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, CheckCircle2, Clock, RefreshCw, Star, MessageSquare, Flag } from "lucide-react";
import { commentApi, decisionApi, optionApi, reportApi, voteApi } from "../../api/domain";
import { buildReportedIdSet } from "../../utils/moderation";

const POLL_LABELS = {
    SINGLE_CHOICE: "Single Choice",
    MULTIPLE_CHOICE: "Multiple Choice",
    RATING: "Rating-Based",
};

function getErrorMessage(error) {
    return (
        error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "Something went wrong. Please try again."
    );
}

/** Star display (read-only) */
function StarDisplay({ value, max = 5 }) {
    return (
        <span className="inline-flex gap-0.5">
            {Array.from({ length: max }, (_, i) => (
                <Star
                    key={i}
                    className={`h-4 w-4 ${i < Math.round(value) ? "fill-orange text-orange" : "text-plum/15"}`}
                />
            ))}
        </span>
    );
}

/** Progress bar for a single option or rating bar */
function ProgressBar({ percentage, colorClass = "bg-sunset" }) {
    return (
        <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-plum/8">
            <div
                className={`h-full rounded-full transition-all ${colorClass}`}
                style={{ width: `${Math.min(percentage, 100)}%` }}
            />
        </div>
    );
}

function RatingResults({ results }) {
    if (!results) return null;
    const { averageRating, ratingDistribution, totalVotes } = results;
    const dist = ratingDistribution ?? {};

    return (
        <div className="mt-4 rounded-xl bg-plum/[0.03] p-4">
            <div className="mb-3 flex items-center gap-3">
                <span className="text-2xl font-extrabold text-orange">
                    {typeof averageRating === "number" ? averageRating.toFixed(1) : "—"}
                </span>
                <div>
                    <StarDisplay value={averageRating ?? 0} />
                    <p className="mt-0.5 text-xs text-plum/40">
                        {totalVotes} rating{totalVotes !== 1 ? "s" : ""}
                    </p>
                </div>
            </div>

            <div className="space-y-1">
                {[5, 4, 3, 2, 1].map((star) => {
                    const count = dist[star] ?? 0;
                    const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                    return (
                        <div key={star} className="flex items-center gap-2 text-xs text-plum/60">
                            <span className="w-6 text-right">{star}★</span>
                            <div className="flex-1">
                                <ProgressBar
                                    percentage={pct}
                                    colorClass={star >= 4 ? "bg-orange" : star === 3 ? "bg-sunset" : "bg-coral"}
                                />
                            </div>
                            <span className="w-8 text-plum/40">{pct}%</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function DecisionInteractions({ decisionId, alreadyFlagged = false, onFlagged }) {
    const [commentsOpen, setCommentsOpen] = useState(false);
    const [comments, setComments] = useState([]);
    const [commentsLoading, setCommentsLoading] = useState(false);
    const [commentText, setCommentText] = useState("");
    const [commentError, setCommentError] = useState("");
    const [postingComment, setPostingComment] = useState(false);

    const [reportOpen, setReportOpen] = useState(false);
    const [reportReason, setReportReason] = useState("");
    const [reporting, setReporting] = useState(false);
    const [reportMsg, setReportMsg] = useState("");

    const loadComments = async () => {
        setCommentsLoading(true);
        setCommentError("");
        try {
            const { data } = await commentApi.getAll(decisionId);
            setComments(Array.isArray(data) ? data : []);
        } catch (err) {
            setCommentError(getErrorMessage(err));
        } finally {
            setCommentsLoading(false);
        }
    };

    const toggleComments = () => {
        const next = !commentsOpen;
        setCommentsOpen(next);
        if (next) loadComments();
    };

    const handleAddComment = async (e) => {
        e.preventDefault();
        if (!commentText.trim() || postingComment) return;
        setPostingComment(true);
        setCommentError("");
        try {
            const { data } = await commentApi.add(decisionId, commentText.trim());
            setComments((prev) => [...prev, data]);
            setCommentText("");
        } catch (err) {
            setCommentError(getErrorMessage(err));
        } finally {
            setPostingComment(false);
        }
    };

    const handleReport = async (e) => {
        e.preventDefault();
        if (!reportReason.trim() || reporting || alreadyFlagged) return;
        setReporting(true);
        setReportMsg("");
        try {
            await reportApi.create("DECISION", decisionId, reportReason.trim());
            setReportReason("");
            setReportOpen(false);
            onFlagged?.(decisionId);
            setReportMsg("Report submitted for moderation review.");
        } catch (err) {
            if (err.response?.status === 409) {
                onFlagged?.(decisionId);
                setReportOpen(false);
            }
            setReportMsg(getErrorMessage(err));
        } finally {
            setReporting(false);
        }
    };

    return (
        <div className="mt-4 border-t border-plum/8 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                    type="button"
                    onClick={toggleComments}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-plum/60 transition hover:bg-plum/5 hover:text-plum"
                >
                    <MessageSquare className="h-3.5 w-3.5" />
                    {commentsOpen ? "Hide Comments" : "Comments"}
                </button>

                <button
                    type="button"
                    disabled={alreadyFlagged}
                    onClick={() => {
                        if (alreadyFlagged) return;
                        setReportOpen((s) => !s);
                        setReportMsg("");
                    }}
                    title={alreadyFlagged ? "Already reported" : "Report poll"}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        alreadyFlagged
                            ? "cursor-default text-burgundy"
                            : "text-plum/45 hover:bg-burgundy/8 hover:text-burgundy"
                    }`}
                >
                    <Flag className="h-3.5 w-3.5" />
                    {alreadyFlagged ? "Reported" : "Report"}
                </button>
            </div>

            {reportMsg && (
                <p className="mt-2 rounded-lg bg-plum/5 px-3 py-1.5 text-xs text-plum/70">
                    {reportMsg}
                </p>
            )}

            {reportOpen && (
                <form onSubmit={handleReport} className="mt-3 space-y-2 rounded-xl border border-burgundy/15 bg-burgundy/5 p-3">
                    <textarea
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        placeholder="Describe why you are reporting this poll…"
                        rows={2}
                        className="w-full rounded-lg border border-plum/10 bg-white px-3 py-2 text-xs text-plum outline-none focus:border-burgundy"
                    />
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setReportOpen(false)}
                            className="rounded-lg border border-plum/10 bg-white px-3 py-1 text-xs text-plum/60"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={!reportReason.trim() || reporting}
                            className="rounded-lg bg-burgundy px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
                        >
                            {reporting ? "Submitting…" : "Submit Report"}
                        </button>
                    </div>
                </form>
            )}

            {commentsOpen && (
                <div className="mt-3 space-y-3 rounded-xl bg-plum/[0.025] p-3">
                    {commentError && (
                        <p className="text-xs text-burgundy">{commentError}</p>
                    )}

                    {commentsLoading ? (
                        <p className="text-xs text-plum/40">Loading comments…</p>
                    ) : comments.length === 0 ? (
                        <p className="text-xs text-plum/40">No comments yet. Be the first to comment.</p>
                    ) : (
                        <div className="max-h-48 space-y-2 overflow-y-auto">
                            {comments.map((c) => (
                                <div key={c.commentId} className="rounded-lg border border-plum/8 bg-white px-3 py-2 text-xs">
                                    <div className="flex items-center justify-between text-[11px] text-plum/45">
                                        <span className="font-semibold text-plum/80">{c.userFullName || "User"}</span>
                                        <span>{c.createdAt ? new Date(c.createdAt).toLocaleString() : ""}</span>
                                    </div>
                                    <p className="mt-1 text-plum/80">{c.commentText}</p>
                                </div>
                            ))}
                        </div>
                    )}

                    <form onSubmit={handleAddComment} className="flex gap-2">
                        <input
                            type="text"
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            placeholder="Write a comment…"
                            maxLength={2000}
                            className="flex-1 rounded-lg border border-plum/10 bg-white px-3 py-1.5 text-xs text-plum outline-none focus:border-sunset"
                        />
                        <button
                            type="submit"
                            disabled={!commentText.trim() || postingComment}
                            className="rounded-lg bg-plum px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                        >
                            {postingComment ? "Posting…" : "Post"}
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
}

function PollCard({
    poll,
    onVote,
    selectedOptions,
    setSelectedOptions,
    rating,
    setRating,
    voted,
    submitting,
    results,
    alreadyFlagged = false,
    onFlagged,
}) {
    const totalVotes = poll.options.reduce(
        (sum, option) => sum + Number(option.voteCount || 0),
        0
    );

    const isRating = poll.pollType === "RATING";
    const isMultiple = poll.pollType === "MULTIPLE_CHOICE";
    const isClosed =
        poll.status !== "OPEN" ||
        (poll.endsAt && new Date(poll.endsAt) < new Date());

    const selected = selectedOptions[poll.decisionId] || [];
    const currentRating = rating[poll.decisionId] || 0;

    return (
        <div className="rounded-2xl border border-plum/8 bg-white p-5 shadow-sm transition-all hover:shadow-md">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="font-semibold leading-snug text-plum">
                        {poll.title}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-plum/40">
                        <span className="rounded-full bg-plum/6 px-2 py-0.5 font-medium">
                            {POLL_LABELS[poll.pollType] || poll.pollType}
                        </span>

                        <span className={`rounded-full px-2 py-0.5 font-medium ${
                            poll.visibility === "ANONYMOUS"
                                ? "bg-purple-100 text-purple-600"
                                : poll.visibility === "PRIVATE"
                                ? "bg-red-50 text-red-500"
                                : "bg-green-50 text-green-600"
                        }`}>
                            {poll.visibility === "ANONYMOUS" ? "🕵️ Anonymous" : poll.visibility === "PRIVATE" ? "🔒 Private" : "🌐 Public"}
                        </span>

                        <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {poll.endsAt
                                ? `Ends ${new Date(poll.endsAt).toLocaleDateString()}`
                                : "No end date"}
                        </span>
                    </div>
                </div>

                {voted && (
                    <span className="flex shrink-0 items-center gap-1 rounded-full bg-sunset/10 px-2.5 py-1 text-xs font-semibold text-sunset">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Voted
                    </span>
                )}

                {isClosed && !voted && (
                    <span className="rounded-full bg-plum/10 px-2.5 py-1 text-xs font-semibold text-plum/50">
                        Closed
                    </span>
                )}
            </div>

            {isRating ? (
                <div className="mt-5">
                    {!voted && !isClosed && (
                        <>
                            <p className="mb-3 text-sm font-medium text-plum/70">
                                Rate from 1 to 5
                            </p>

                            <div className="flex gap-2">
                                {[1, 2, 3, 4, 5].map((value) => (
                                    <button
                                        key={value}
                                        type="button"
                                        disabled={voted || isClosed || submitting}
                                        onClick={() =>
                                            setRating((previous) => ({
                                                ...previous,
                                                [poll.decisionId]: value,
                                            }))
                                        }
                                        className={`h-10 w-10 rounded-xl border text-sm font-bold transition ${
                                            currentRating === value
                                                ? "border-orange bg-orange/10 text-orange"
                                                : "border-plum/10 text-plum/60 hover:border-orange"
                                        } disabled:cursor-not-allowed disabled:opacity-50`}
                                    >
                                        {value}
                                    </button>
                                ))}
                            </div>

                            <button
                                type="button"
                                disabled={!currentRating || submitting}
                                onClick={() =>
                                    onVote(poll.decisionId, null, currentRating)
                                }
                                className="mt-4 rounded-xl bg-gradient-to-r from-coral to-sunset px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                Submit Rating
                            </button>
                        </>
                    )}

                    {/* Rating results */}
                    <RatingResults results={results} />
                </div>
            ) : (
                <div className="mt-4 space-y-3">
                    {poll.options.map((option) => {
                        const count = Number(option.voteCount || 0);
                        const percentage =
                            totalVotes > 0
                                ? Math.round((count / totalVotes) * 100)
                                : 0;

                        const isSelected = selected.includes(option.optionId);

                        return (
                            <div key={option.optionId}>
                                <button
                                    type="button"
                                    disabled={voted || isClosed || submitting}
                                    onClick={() => {
                                        if (isMultiple) {
                                            setSelectedOptions((previous) => {
                                                const current =
                                                    previous[poll.decisionId] || [];

                                                const next = current.includes(
                                                    option.optionId
                                                )
                                                    ? current.filter(
                                                        (id) => id !== option.optionId
                                                    )
                                                    : [...current, option.optionId];

                                                return {
                                                    ...previous,
                                                    [poll.decisionId]: next,
                                                };
                                            });
                                        } else {
                                            onVote(
                                                poll.decisionId,
                                                option.optionId
                                            );
                                        }
                                    }}
                                    className={`relative w-full overflow-hidden rounded-xl border px-4 py-3 text-left text-sm transition ${
                                        isSelected
                                            ? "border-sunset bg-sunset/5"
                                            : "border-plum/12 hover:border-sunset hover:bg-sunset/5"
                                    } disabled:cursor-default`}
                                >
                                    {(totalVotes > 0 || voted) && (
                                        <span
                                            className="absolute inset-y-0 left-0 rounded-xl bg-sunset/10 transition-all"
                                            style={{ width: `${percentage}%` }}
                                        />
                                    )}

                                    <span className="relative flex items-center justify-between gap-3">
                                        <span className="flex items-center gap-2 font-medium text-plum/80">
                                            {isMultiple && (
                                                <span
                                                    className={`flex h-4 w-4 items-center justify-center rounded border ${
                                                        isSelected
                                                            ? "border-sunset bg-sunset text-white"
                                                            : "border-plum/30"
                                                    }`}
                                                >
                                                    {isSelected ? "✓" : ""}
                                                </span>
                                            )}
                                            {option.optionText}
                                        </span>

                                        <span className="font-bold text-sunset">
                                            {totalVotes > 0
                                                ? `${percentage}%`
                                                : "0%"}
                                            {voted && ` (${count})`}
                                        </span>
                                    </span>
                                </button>
                            </div>
                        );
                    })}

                    {isMultiple && !voted && !isClosed && (
                        <button
                            type="button"
                            disabled={selected.length === 0 || submitting}
                            onClick={() => onVote(poll.decisionId, selected)}
                            className="mt-2 rounded-xl bg-gradient-to-r from-coral to-sunset px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            Submit Selected Options ({selected.length})
                        </button>
                    )}
                </div>
            )}

            <p className="mt-4 text-xs text-plum/40">
                {totalVotes} option vote{totalVotes !== 1 ? "s" : ""} total
            </p>

            <DecisionInteractions
                decisionId={poll.decisionId}
                alreadyFlagged={alreadyFlagged}
                onFlagged={onFlagged}
            />
        </div>
    );
}

export default function MyVotes() {
    const [polls, setPolls] = useState([]);
    const [votedPolls, setVotedPolls] = useState([]);
    const [reportedDecisionIds, setReportedDecisionIds] = useState(new Set());
    const [selectedOptions, setSelectedOptions] = useState({});
    const [ratings, setRatings] = useState({});
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    // Map: decisionId → VoteResultsResponse for RATING polls
    const [ratingResults, setRatingResults] = useState({});

    const loadPolls = async () => {
        setLoading(true);
        setError("");

        try {
            const [response, repRes] = await Promise.all([
                decisionApi.getAll(),
                reportApi.getMyTargets("DECISION").catch(() => ({ data: [] })),
            ]);
            setReportedDecisionIds(buildReportedIdSet(repRes.data));
            const decisions = Array.isArray(response.data)
                ? response.data
                : [];

            const pollsWithOptions = await Promise.all(
                decisions.map(async (decision) => {
                    if (decision.pollType === "RATING") {
                        return { ...decision, options: [] };
                    }

                    try {
                        const optionResponse = await optionApi.getAll(
                            decision.decisionId
                        );

                        return {
                            ...decision,
                            options: Array.isArray(optionResponse.data)
                                ? optionResponse.data
                                : [],
                        };
                    } catch {
                        return { ...decision, options: [] };
                    }
                })
            );

            setPolls(pollsWithOptions);

            // Load rating results for RATING polls
            const ratingPolls = pollsWithOptions.filter(p => p.pollType === "RATING");
            const ratingResultsMap = {};
            await Promise.all(
                ratingPolls.map(async (poll) => {
                    try {
                        const res = await voteApi.getResults(poll.decisionId);
                        ratingResultsMap[poll.decisionId] = res.data;
                    } catch {
                        // If forbidden (private poll) or other error, skip
                    }
                })
            );
            setRatingResults(ratingResultsMap);
        } catch (err) {
            console.error("Failed to load polls:", err);
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        loadPolls();
    }, []);

    const handleVote = async (decisionId, optionIds, ratingValue) => {
        if (submitting) return;

        setSubmitting(true);
        setError("");
        setSuccess("");

        try {
            if (ratingValue !== undefined && ratingValue !== null) {
                await voteApi.cast(decisionId, {
                    rating: ratingValue,
                });
            } else if (Array.isArray(optionIds)) {
                // Submit each selected option separately because
                // the backend accepts one optionId per request.
                for (const optionId of optionIds) {
                    await voteApi.cast(decisionId, {
                        optionId,
                    });
                }
            } else {
                await voteApi.cast(decisionId, {
                    optionId: optionIds,
                });
            }

            setVotedPolls((previous) =>
                previous.includes(decisionId)
                    ? previous
                    : [...previous, decisionId]
            );

            setSuccess("Your vote has been submitted successfully.");

            await loadPolls();
        } catch (err) {
            console.error("Vote submission failed:", err);

            setError(
                getErrorMessage(err) +
                " If this was a multiple-choice vote, some selected options may already have been recorded."
            );

            await loadPolls();
        } finally {
            setSubmitting(false);
        }
    };

    const openPolls = polls.filter(
        (poll) =>
            poll.status === "OPEN" &&
            (!poll.endsAt || new Date(poll.endsAt) >= new Date())
    );

    const closedPolls = polls.filter(
        (poll) => !openPolls.includes(poll)
    );

    return (
        <div className="space-y-8 pb-10">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-extrabold text-plum">
                        Available Polls
                    </h1>
                    <p className="mt-1 text-sm text-plum/50">
                        {polls.length} poll{polls.length !== 1 ? "s" : ""} available
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={loadPolls}
                        disabled={loading}
                        title="Refresh polls"
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-plum/10 bg-white text-plum/60 hover:text-sunset disabled:opacity-50"
                    >
                        <RefreshCw className="h-4 w-4" />
                    </button>

                    <Link
                        to="/dashboard/polls/new"
                        className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-coral to-sunset px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-sunset/25 transition hover:brightness-105"
                    >
                        <Plus className="h-4 w-4" />
                        New Poll
                    </Link>
                </div>
            </div>

            {error && (
                <div className="rounded-xl border border-coral/30 bg-coral/5 p-4 text-sm text-coral">
                    {error}
                </div>
            )}

            {success && (
                <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
                    {success}
                </div>
            )}

            {loading ? (
                <div className="py-16 text-center text-sm text-plum/50">
                    Loading polls...
                </div>
            ) : polls.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-plum/15 bg-white py-20 text-center">
                    <p className="text-4xl">🗳️</p>
                    <p className="mt-3 text-base font-semibold text-plum/50">
                        No polls found
                    </p>
                    <p className="mt-1 text-sm text-plum/30">
                        Create a poll and let your community vote
                    </p>
                    <Link
                        to="/dashboard/polls/new"
                        className="mt-5 rounded-xl bg-gradient-to-r from-coral to-sunset px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:brightness-105"
                    >
                        Start a Poll
                    </Link>
                </div>
            ) : (
                <>
                    {openPolls.length > 0 && (
                        <section>
                            <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-plum/40">
                                Open Polls ({openPolls.length})
                            </h2>

                            <div className="grid gap-4 sm:grid-cols-2">
                                {openPolls.map((poll) => (
                                    <PollCard
                                        key={poll.decisionId}
                                        poll={poll}
                                        onVote={handleVote}
                                        selectedOptions={selectedOptions}
                                        setSelectedOptions={setSelectedOptions}
                                        rating={ratings}
                                        setRating={setRatings}
                                        voted={votedPolls.includes(poll.decisionId)}
                                        submitting={submitting}
                                        results={ratingResults[poll.decisionId]}
                                        alreadyFlagged={reportedDecisionIds.has(Number(poll.decisionId))}
                                        onFlagged={(decisionId) =>
                                            setReportedDecisionIds((prev) => new Set([...prev, Number(decisionId)]))
                                        }
                                    />
                                ))}
                            </div>
                        </section>
                    )}

                    {closedPolls.length > 0 && (
                        <section>
                            <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-plum/40">
                                Closed Polls ({closedPolls.length})
                            </h2>

                            <div className="grid gap-4 sm:grid-cols-2">
                                {closedPolls.map((poll) => (
                                    <PollCard
                                        key={poll.decisionId}
                                        poll={poll}
                                        onVote={handleVote}
                                        selectedOptions={selectedOptions}
                                        setSelectedOptions={setSelectedOptions}
                                        rating={ratings}
                                        setRating={setRatings}
                                        voted={votedPolls.includes(poll.decisionId)}
                                        submitting={submitting}
                                        results={ratingResults[poll.decisionId]}
                                        alreadyFlagged={reportedDecisionIds.has(Number(poll.decisionId))}
                                        onFlagged={(decisionId) =>
                                            setReportedDecisionIds((prev) => new Set([...prev, Number(decisionId)]))
                                        }
                                    />
                                ))}
                            </div>
                        </section>
                    )}
                </>
            )}
        </div>
    );
}
