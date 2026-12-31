import { useEffect, useState } from "react";
import { BarChart3, RefreshCw } from "lucide-react";
import { useAuth } from "../../auth/useAuth.js";
import { listModeratorPolls } from "../../services/decisionApi.js";

function ModeratorPolls() {
  const { token } = useAuth();
  const [polls, setPolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    listModeratorPolls(token)
      .then((items) => {
        if (active) {
          setPolls(items);
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Could not load community polls.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [token, reloadKey]);

  return (
    <section className="min-h-full space-y-7 pb-8">
      <div className="dh-section-banner flex flex-wrap items-center justify-between gap-4 rounded-3xl p-7 text-white shadow-xl sm:p-9">
        <div>
          <p className="text-sm font-medium">MODERATOR WORKSPACE / POLLS</p>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Poll monitoring</h1>
          <p className="mt-2 text-sm">Track community polls, participation, and live results.</p>
        </div>
        <button
          type="button"
          onClick={() => setReloadKey((value) => value + 1)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 font-semibold text-violet-700 disabled:opacity-60"
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {error ? null : loading ? (
        <p className="rounded-2xl bg-white p-8 text-slate-600">Loading community polls…</p>
      ) : polls.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <BarChart3 className="mx-auto text-violet-600" size={34} />
          <h2 className="mt-3 text-xl font-bold text-slate-900">No community polls yet</h2>
          <p className="mt-2 text-slate-600">Polls linked to community decision boards will appear here.</p>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          {polls.map((poll) => (
            <article key={poll.pollId} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-violet-700">{poll.communityName}</p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">{poll.question}</h2>
                  <p className="mt-1 text-sm text-slate-500">Decision: {poll.decisionTitle}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${poll.active ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>
                  {poll.active ? "Open" : "Closed"}
                </span>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <p className="rounded-xl bg-slate-50 p-3"><span className="block text-slate-500">Votes</span><strong className="text-lg text-slate-900">{poll.results.totalVotes}</strong></p>
                <p className="rounded-xl bg-slate-50 p-3"><span className="block text-slate-500">Community members</span><strong className="text-lg text-slate-900">{poll.eligibleMembers}</strong></p>
              </div>
              {poll.type === "RATING" && poll.results.averageRating != null && (
                <p className="mt-4 text-sm font-semibold text-slate-700">Average rating: {poll.results.averageRating} / 5</p>
              )}
              {poll.results.options?.length > 0 && (
                <ul className="mt-4 space-y-3">
                  {poll.results.options.map((option) => (
                    <li key={option.optionId}>
                      <div className="mb-1 flex justify-between gap-3 text-sm text-slate-700">
                        <span>{option.label}</span><span>{option.votes} ({option.percentage}%)</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-violet-600" style={{ width: `${Math.min(Number(option.percentage), 100)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-4 text-xs text-slate-500">{poll.anonymous ? "Anonymous voting: voter identities are hidden." : "Voter identities are not shown in this monitor."}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default ModeratorPolls;
