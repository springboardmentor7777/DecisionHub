import { useEffect, useMemo, useState } from "react";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import {
  BarChart3,
  Building2,
  MessageCircle,
  Vote,
} from "lucide-react";
import { useAuth } from "../../auth/useAuth.js";
import {
  getAnalyticsSummary,
  getPollResults,
  listDecisionBoards,
  listDecisionPolls,
} from "../../services/decisionApi.js";

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
);

const chartColors = ["#7c3aed", "#4f46e5", "#0ea5e9", "#10b981", "#f59e0b", "#f43f5e"];

function Analytics() {
  const { token } = useAuth();
  const [summary, setSummary] = useState(null);
  const [boards, setBoards] = useState([]);
  const [polls, setPolls] = useState([]);
  const [selectedPollId, setSelectedPollId] = useState("");
  const [pollResults, setPollResults] = useState(null);
  const [loadedPollId, setLoadedPollId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getAnalyticsSummary(token), listDecisionBoards(token)])
      .then(async ([analytics, decisionBoards]) => {
        const pollsByBoard = await Promise.all(
          decisionBoards.map(async (board) => {
            const boardPolls = await listDecisionPolls(token, board.id);
            return boardPolls.map((poll) => ({
              ...poll,
              boardTitle: board.title,
            }));
          }),
        );
        if (active) {
          const allPolls = pollsByBoard.flat();
          setSummary(analytics);
          setBoards(decisionBoards);
          setPolls(allPolls);
          setSelectedPollId((current) => current || String(allPolls[0]?.id ?? ""));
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

  useEffect(() => {
    if (!selectedPollId) {
      return undefined;
    }

    let active = true;
    getPollResults(token, selectedPollId)
      .then((results) => {
        if (active) {
          setPollResults(results);
          setLoadedPollId(selectedPollId);
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) {
          setLoadedPollId(selectedPollId);
          setError(requestError.message);
        }
      });

    return () => {
      active = false;
    };
  }, [token, selectedPollId]);

  const loadingResults = Boolean(selectedPollId) && loadedPollId !== selectedPollId;
  const selectedPollResults = String(pollResults?.pollId ?? "") === selectedPollId
    ? pollResults
    : null;

  const cards = summary ? [
    { label: "Decision boards", value: summary.decisionBoards, note: `${summary.activeDecisionBoards} active`, icon: BarChart3 },
    { label: "Polls", value: summary.polls, note: `${summary.activePolls} open`, icon: Vote },
    { label: "Votes received", value: summary.votesReceived, note: "Across your polls", icon: Vote },
    { label: "Discussion comments", value: summary.discussionComments, note: "On your boards", icon: MessageCircle },
    { label: "Communities owned", value: summary.communitiesOwned, note: "Created by you", icon: Building2 },
    { label: "Community memberships", value: summary.communitiesJoined, note: "Including communities you own", icon: Building2 },
  ] : [];

  const pollCountChart = useMemo(() => ({
    labels: boards.map((board) => board.title),
    datasets: [{
      label: "Polls",
      data: boards.map((board) => polls.filter((poll) => poll.decisionId === board.id).length),
      backgroundColor: "#7c3aed",
      borderRadius: 8,
      maxBarThickness: 36,
    }],
  }), [boards, polls]);

  const voteDistributionChart = useMemo(() => ({
    labels: selectedPollResults?.options.map((option) => option.label) ?? [],
    datasets: [{
      label: "Votes",
      data: selectedPollResults?.options.map((option) => option.votes) ?? [],
      backgroundColor: chartColors,
      borderWidth: 0,
    }],
  }), [selectedPollResults]);

  return (
    <section className="min-h-full space-y-7 pb-8">
      <div className="dh-section-banner rounded-3xl p-7 text-white shadow-xl sm:p-9">
        <p className="text-sm font-medium">WORKSPACE / ANALYTICS</p>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Analytics</h1>
        <p className="mt-2 text-sm">
          Explore decision activity, poll participation, and option popularity.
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
        <>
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

          <div className="grid gap-5 xl:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-bold text-slate-900">Poll activity by decision</h2>
              <p className="mt-1 text-sm text-slate-500">Number of polls created for each board.</p>
              {boards.length ? (
                <div className="mt-5 h-72">
                  <Bar
                    aria-label="Bar chart showing poll counts by decision board"
                    data={pollCountChart}
                    options={{
                      maintainAspectRatio: false,
                      indexAxis: "y",
                      plugins: { legend: { display: false } },
                      scales: {
                        x: { beginAtZero: true, ticks: { precision: 0 } },
                        y: { grid: { display: false } },
                      },
                    }}
                  />
                </div>
              ) : (
                <p className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                  Create a decision board to see activity here.
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Vote distribution</h2>
                  <p className="mt-1 text-sm text-slate-500">Compare votes received by each poll option.</p>
                </div>
                {polls.length > 0 && (
                  <label className="w-full text-sm font-medium text-slate-700 sm:w-auto">
                    Poll
                    <select
                      aria-label="Choose a poll to view vote distribution"
                      value={selectedPollId}
                      onChange={(event) => setSelectedPollId(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 sm:max-w-64"
                    >
                      {polls.map((poll) => (
                        <option key={poll.id} value={poll.id}>
                          {poll.boardTitle} — {poll.question}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              {loadingResults ? (
                <p role="status" className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                  Loading poll results...
                </p>
              ) : selectedPollResults?.options.length ? (
                <div className="mt-4 grid items-center gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
                  <div className="mx-auto h-56 w-full max-w-56">
                    <Doughnut
                      aria-label="Doughnut chart showing votes by poll option"
                      data={voteDistributionChart}
                      options={{
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        cutout: "62%",
                      }}
                    />
                  </div>
                  <div>
                    <p className="mb-3 text-sm font-semibold text-slate-700">
                      {selectedPollResults.totalVotes} total vote{selectedPollResults.totalVotes === 1 ? "" : "s"}
                    </p>
                    <ul className="space-y-2">
                      {selectedPollResults.options.map((option, index) => (
                        <li key={option.optionId} className="flex items-center justify-between gap-3 text-sm">
                          <span className="flex min-w-0 items-center gap-2 text-slate-700">
                            <span
                              aria-hidden="true"
                              className="size-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: chartColors[index % chartColors.length] }}
                            />
                            <span className="truncate">{option.label}</span>
                          </span>
                          <span className="shrink-0 font-semibold text-slate-900">
                            {option.votes} · {option.percentage}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : (
                <p className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                  {polls.length ? "This poll has no options or votes to chart yet." : "Create a poll to see vote distribution."}
                </p>
              )}
            </section>
          </div>
        </>
      ) : null}
    </section>
  );
}

export default Analytics;
