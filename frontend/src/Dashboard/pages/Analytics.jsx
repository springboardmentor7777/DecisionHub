import { useEffect, useState } from "react";
import {
  BarChart3,
  Building2,
  MessageCircle,
  Vote,
} from "lucide-react";
import { useAuth } from "../../auth/useAuth.js";
import { getAnalyticsSummary } from "../../services/decisionApi.js";

function Analytics() {
  const { token } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getAnalyticsSummary(token)
      .then((data) => {
        if (active) {
          setSummary(data);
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
    { label: "Decision boards", value: summary.decisionBoards, note: `${summary.activeDecisionBoards} active`, icon: BarChart3 },
    { label: "Polls", value: summary.polls, note: `${summary.activePolls} open`, icon: Vote },
    { label: "Votes received", value: summary.votesReceived, note: "Across your polls", icon: Vote },
    { label: "Discussion comments", value: summary.discussionComments, note: "On your boards", icon: MessageCircle },
    { label: "Communities owned", value: summary.communitiesOwned, note: "Created by you", icon: Building2 },
    { label: "Community memberships", value: summary.communitiesJoined, note: "Including communities you own", icon: Building2 },
  ] : [];

  return (
    <section className="min-h-full space-y-7 pb-8">
      <div className="rounded-3xl bg-gradient-to-br from-sky-700 via-blue-700 to-indigo-700 p-7 text-white shadow-xl sm:p-9">
        <p className="text-sm font-medium text-sky-100">WORKSPACE / ANALYTICS</p>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Analytics</h1>
        <p className="mt-2 text-sm text-sky-100">
          A summary of your decisions, polls, discussions, and communities.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}
      {loading ? (
        <p className="rounded-2xl bg-white p-8 text-center text-slate-500">Loading analytics...</p>
      ) : summary ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map(({ label, value, note, icon: Icon }) => (
            <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <Icon size={22} className="text-blue-700" />
              <p className="mt-4 text-sm text-slate-500">{label}</p>
              <p className="mt-1 text-3xl font-bold text-slate-900">{value}</p>
              <p className="mt-1 text-xs text-slate-500">{note}</p>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}

export default Analytics;
