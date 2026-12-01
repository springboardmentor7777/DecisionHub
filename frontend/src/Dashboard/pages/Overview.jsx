import { useEffect, useState } from "react";
import {
  BarChart3,
  Building2,
  MessageCircle,
  Vote,
} from "lucide-react";
import { useAuth } from "../../auth/useAuth.js";
import {
  getAnalyticsSummary,
  listDecisionBoards,
} from "../../services/decisionApi.js";

function Overview({ onCreateDecision }) {
  const { token } = useAuth();
  const [summary, setSummary] = useState(null);
  const [recentBoards, setRecentBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getAnalyticsSummary(token), listDecisionBoards(token)])
      .then(([analytics, boards]) => {
        if (active) {
          setSummary(analytics);
          setRecentBoards(boards.slice(0, 5));
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const cards = summary ? [
    { label: "Decision boards", value: summary.decisionBoards, note: "Across your workspace", icon: BarChart3 },
    { label: "Active polls", value: summary.activePolls, note: `${summary.votesReceived} votes received`, icon: Vote },
    { label: "Communities", value: summary.communitiesJoined, note: "Your memberships", icon: Building2 },
    { label: "Discussion comments", value: summary.discussionComments, note: "On your decision boards", icon: MessageCircle },
  ] : [];

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-br from-violet-700 via-violet-600 to-indigo-600 p-7 text-white shadow-xl sm:p-9">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">Welcome back!</h1>
          <p className="mt-2 text-sm text-violet-100">Here’s what’s happening with your decisions today.</p>
        </div>
        <button
          type="button"
          onClick={onCreateDecision}
          className="rounded-xl bg-white px-5 py-3 font-semibold text-violet-700 shadow-lg hover:bg-violet-50"
        >
          + Create Decision
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}
      {loading ? (
        <p className="rounded-2xl bg-white p-8 text-center text-slate-500">Loading your workspace...</p>
      ) : summary ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map(({ label, value, note, icon: Icon }) => (
              <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <Icon size={22} className="text-violet-700" />
                <p className="mt-4 text-sm text-slate-500">{label}</p>
                <p className="mt-1 text-3xl font-bold text-slate-900">{value}</p>
                <p className="mt-1 text-xs text-slate-500">{note}</p>
              </article>
            ))}
          </div>
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">Recent decision boards</h2>
            {recentBoards.length ? (
              <ul className="mt-4 divide-y divide-slate-100">
                {recentBoards.map((board) => (
                  <li key={board.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <span className="font-medium text-slate-800">{board.title}</span>
                    <span className="text-sm text-slate-500">{board.category} · {board.status.toLowerCase()}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-slate-500">Your decision boards will appear here.</p>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}

export default Overview;
