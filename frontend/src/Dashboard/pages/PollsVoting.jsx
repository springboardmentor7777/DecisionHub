import { useCallback, useEffect, useState } from "react";
import { BarChart3, Plus, Vote, X } from "lucide-react";
import { useAuth } from "../../auth/useAuth.js";
import { getCurrentUser } from "../../services/authApi.js";
import { listDecisionBoards } from "../../services/decisionApi.js";
import {
  castPollVote,
  closeDecisionPoll,
  createDecisionPoll,
  getPollResults,
  listDecisionPolls,
} from "../../services/decisionApi.js";

function PollsVoting() {
  const { token } = useAuth();
  const [boards, setBoards] = useState([]);
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedBoard, setSelectedBoard] = useState("");
  const [currentUserId, setCurrentUserId] = useState(null);
  const [question, setQuestion] = useState("");
  const [type, setType] = useState("SINGLE_CHOICE");
  const [anonymous, setAnonymous] = useState(false);
  const [optionLabels, setOptionLabels] = useState(["", ""]);
  const [selections, setSelections] = useState({});
  const [ratings, setRatings] = useState({});
  const [results, setResults] = useState({});
  const [votedPolls, setVotedPolls] = useState({});
  const [busyPoll, setBusyPoll] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [decisionBoards, profile] = await Promise.all([
        listDecisionBoards(token),
        getCurrentUser(token),
      ]);
      setCurrentUserId(profile.id);
      setBoards(decisionBoards);
      const groupedPolls = await Promise.all(
        decisionBoards.map(async (board) => {
          const boardPolls = await listDecisionPolls(token, board.id);
          return boardPolls.map((poll) => ({
            ...poll,
            boardTitle: board.title,
            ownerId: board.ownerId,
          }));
        }),
      );
      setPolls(groupedPolls.flat());
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    let active = true;
    Promise.all([listDecisionBoards(token), getCurrentUser(token)])
      .then(async ([decisionBoards, profile]) => {
        const groupedPolls = await Promise.all(
          decisionBoards.map(async (board) => {
            const boardPolls = await listDecisionPolls(token, board.id);
            return boardPolls.map((poll) => ({
              ...poll,
              boardTitle: board.title,
              ownerId: board.ownerId,
            }));
          }),
        );
        if (active) {
          setBoards(decisionBoards);
          setCurrentUserId(profile.id);
          setPolls(groupedPolls.flat());
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  function resetForm() {
    setSelectedBoard("");
    setQuestion("");
    setType("SINGLE_CHOICE");
    setAnonymous(false);
    setOptionLabels(["", ""]);
  }

  async function handleCreate(event) {
    event.preventDefault();
    if (!selectedBoard) {
      setError("Choose a decision board for this poll.");
      return;
    }
    const options = optionLabels.map((label) => label.trim()).filter(Boolean);
    if (type !== "RATING" && options.length < 2) {
      setError("Choice polls need at least two options.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await createDecisionPoll(token, selectedBoard, {
        question: question.trim(),
        type,
        anonymous,
        options: type === "RATING" ? [] : options,
      });
      resetForm();
      setIsModalOpen(false);
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVote(poll) {
    const optionIds = selections[poll.id] ?? [];
    const rating = Number(ratings[poll.id]);
    if (poll.type === "RATING" && (!rating || rating < 1 || rating > 5)) {
      setError("Choose a rating from 1 to 5.");
      return;
    }
    if (poll.type !== "RATING" && optionIds.length === 0) {
      setError("Select an option before voting.");
      return;
    }

    setBusyPoll(poll.id);
    setError("");
    try {
      await castPollVote(token, poll.id, {
        optionIds: poll.type === "RATING" ? [] : optionIds,
        rating: poll.type === "RATING" ? rating : null,
      });
      setVotedPolls((current) => ({ ...current, [poll.id]: true }));
      const pollResults = await getPollResults(token, poll.id);
      setResults((current) => ({ ...current, [poll.id]: pollResults }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyPoll(null);
    }
  }

  async function showResults(pollId) {
    setBusyPoll(pollId);
    setError("");
    try {
      const pollResults = await getPollResults(token, pollId);
      setResults((current) => ({ ...current, [pollId]: pollResults }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyPoll(null);
    }
  }

  async function handleClose(poll) {
    setBusyPoll(poll.id);
    setError("");
    try {
      const updated = await closeDecisionPoll(token, poll.id);
      setPolls((current) => current.map((item) => item.id === poll.id ? {
        ...item,
        active: updated.active,
      } : item));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyPoll(null);
    }
  }

  return (
    <section className="min-h-full space-y-7 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-br from-blue-700 via-indigo-700 to-violet-700 p-7 text-white shadow-xl sm:p-9">
        <div>
          <p className="text-sm font-medium text-blue-100">WORKSPACE / POLLS</p>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Polls & Voting</h1>
          <p className="mt-2 text-sm text-blue-100">
            Create polls for your decision boards, vote, and view results.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError("");
            setIsModalOpen(true);
          }}
          disabled={!boards.some((board) => board.ownerId === currentUserId)}
          className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-semibold text-indigo-700 disabled:opacity-50"
        >
          <Plus size={18} />
          Create poll
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="rounded-2xl bg-white p-8 text-center text-slate-500">Loading polls...</p>
      ) : polls.length ? (
        <div className="space-y-5">
          {polls.map((poll) => (
            <PollCard
              key={poll.id}
              poll={poll}
              result={results[poll.id]}
              voted={votedPolls[poll.id]}
              selection={selections[poll.id] ?? []}
              rating={ratings[poll.id] ?? ""}
              busy={busyPoll === poll.id}
              canClose={poll.ownerId === currentUserId}
              onSelect={(optionId, checked) => {
                setSelections((current) => {
                  const existing = current[poll.id] ?? [];
                  const next = poll.type === "MULTIPLE_CHOICE"
                    ? checked
                      ? [...existing, optionId]
                      : existing.filter((id) => id !== optionId)
                    : checked ? [optionId] : [];
                  return { ...current, [poll.id]: next };
                });
              }}
              onRating={(value) => setRatings((current) => ({ ...current, [poll.id]: value }))}
              onVote={() => handleVote(poll)}
              onResults={() => showResults(poll.id)}
              onClose={() => handleClose(poll)}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">
          <Vote size={40} className="mx-auto text-indigo-500" />
          <h2 className="mt-4 text-xl font-bold text-slate-900">No polls yet</h2>
          <p className="mt-2 text-sm text-slate-500">
            Create a decision board first, then add a poll to it.
          </p>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form onSubmit={handleCreate} className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Create a poll</h2>
                <p className="mt-1 text-sm text-slate-500">Polls belong to a decision board you own.</p>
              </div>
              <button type="button" onClick={() => setIsModalOpen(false)} aria-label="Close">
                <X size={21} />
              </button>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              Decision board
              <select
                required
                value={selectedBoard}
                onChange={(event) => setSelectedBoard(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"
              >
                <option value="">Select a board</option>
                {boards.filter((board) => board.ownerId === currentUserId).map((board) => (
                  <option key={board.id} value={board.id}>
                    {board.title} ({board.category || "Uncategorized"})
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Poll question
              <input
                required
                maxLength={250}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3"
                placeholder="What should we choose?"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Poll type
              <select
                value={type}
                onChange={(event) => setType(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"
              >
                <option value="SINGLE_CHOICE">Single choice</option>
                <option value="MULTIPLE_CHOICE">Multiple choice</option>
                <option value="RATING">Rating (1–5)</option>
              </select>
            </label>
            {type !== "RATING" && (
              <div className="space-y-3">
                <p className="text-sm font-medium text-slate-700">Options</p>
                {optionLabels.map((label, index) => (
                  <input
                    key={index}
                    required
                    maxLength={200}
                    value={label}
                    onChange={(event) => setOptionLabels((current) =>
                      current.map((item, itemIndex) => itemIndex === index ? event.target.value : item),
                    )}
                    className="w-full rounded-xl border border-slate-200 px-4 py-3"
                    placeholder={`Option ${index + 1}`}
                  />
                ))}
                {optionLabels.length < 50 && (
                  <button
                    type="button"
                    onClick={() => setOptionLabels((current) => [...current, ""])}
                    className="text-sm font-semibold text-violet-700"
                  >
                    + Add option
                  </button>
                )}
              </div>
            )}
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={anonymous}
                onChange={(event) => setAnonymous(event.target.checked)}
              />
              Anonymous poll
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white disabled:opacity-50"
            >
              {submitting ? "Creating..." : "Create poll"}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

function PollCard({
  poll,
  result,
  voted,
  selection,
  rating,
  busy,
  canClose,
  onSelect,
  onRating,
  onVote,
  onResults,
  onClose,
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">{poll.boardTitle}</p>
          <h2 className="mt-2 text-lg font-bold text-slate-900">{poll.question}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {poll.type.replaceAll("_", " ").toLowerCase()} · {poll.active ? "Open" : "Closed"}
            {poll.anonymous ? " · Anonymous" : ""}
          </p>
        </div>
        <BarChart3 size={21} className="text-indigo-500" />
      </div>

      <div className="mt-4 space-y-2">
        {poll.type === "RATING" ? (
          <label className="block max-w-xs text-sm font-medium text-slate-700">
            Your rating
            <select
              value={rating}
              disabled={!poll.active || voted}
              onChange={(event) => onRating(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 disabled:bg-slate-100"
            >
              <option value="">Choose 1–5</option>
              {[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
        ) : poll.options.map((option) => (
          <label key={option.id} className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
            <input
              type={poll.type === "MULTIPLE_CHOICE" ? "checkbox" : "radio"}
              name={`poll-${poll.id}`}
              checked={selection.includes(option.id)}
              disabled={!poll.active || voted}
              onChange={(event) => onSelect(option.id, event.target.checked)}
            />
            {option.label}
          </label>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {poll.active && !voted && (
          <button
            type="button"
            onClick={onVote}
            disabled={busy}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Submitting..." : "Submit vote"}
          </button>
        )}
        <button
          type="button"
          onClick={onResults}
          disabled={busy}
          className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
        >
          View results
        </button>
        {poll.active && canClose && (
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 disabled:opacity-50"
          >
            Close poll
          </button>
        )}
      </div>

      {result && (
        <div className="mt-4 rounded-xl bg-indigo-50 p-4 text-sm">
          <p className="font-semibold text-indigo-900">
            {result.totalVotes} vote{result.totalVotes === 1 ? "" : "s"}
            {result.averageRating !== null && ` · Average rating ${result.averageRating}/5`}
          </p>
          {result.options.map((option) => (
            <div key={option.optionId} className="mt-3">
              <div className="flex justify-between gap-3 text-slate-700">
                <span>{option.label}</span>
                <span>{option.votes} · {option.percentage}%</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-white">
                <div className="h-full rounded-full bg-indigo-500" style={{ width: `${option.percentage}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

export default PollsVoting;
