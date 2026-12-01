import { useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { useAuth } from "../../auth/useAuth.js";
import {
  getDecisionReport,
  listDecisionBoards,
} from "../../services/decisionApi.js";

function Reports() {
  const { token } = useAuth();
  const [boards, setBoards] = useState([]);
  const [selectedBoardId, setSelectedBoardId] = useState("");
  const [report, setReport] = useState(null);
  const [loadingBoards, setLoadingBoards] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    listDecisionBoards(token)
      .then((items) => {
        if (active) {
          setBoards(items);
          setSelectedBoardId((current) => current || String(items[0]?.id ?? ""));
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

  async function handleGenerate(event) {
    event.preventDefault();
    if (!selectedBoardId) return;
    setGenerating(true);
    setError("");
    try {
      setReport(await getDecisionReport(token, selectedBoardId));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setGenerating(false);
    }
  }

  function handleDownload() {
    if (!report) return;
    const safeTitle = report.title.replace(/[^a-z0-9-]+/gi, "-").replace(/^-|-$/g, "");
    const url = URL.createObjectURL(new Blob(
      [JSON.stringify(report, null, 2)],
      { type: "application/json" },
    ));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${safeTitle || "decision"}-report.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="min-h-full space-y-7 pb-8">
      <div className="rounded-3xl bg-gradient-to-br from-cyan-700 via-teal-700 to-emerald-700 p-7 text-white shadow-xl sm:p-9">
        <p className="text-sm font-medium text-cyan-100">WORKSPACE / REPORTS</p>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Reports</h1>
        <p className="mt-2 text-sm text-cyan-100">
          Generate and download a snapshot of a decision board and its polls.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}

      {loadingBoards ? (
        <p className="rounded-2xl bg-white p-8 text-center text-slate-500">Loading decision boards...</p>
      ) : boards.length ? (
        <>
          <form onSubmit={handleGenerate} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row">
            <label className="flex-1 text-sm font-medium text-slate-700">
              Decision board
              <select
                value={selectedBoardId}
                onChange={(event) => {
                  setSelectedBoardId(event.target.value);
                  setReport(null);
                }}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3"
              >
                {boards.map((board) => (
                  <option key={board.id} value={board.id}>{board.title}</option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={generating}
              className="self-end rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white disabled:opacity-50"
            >
              {generating ? "Generating..." : "Generate report"}
            </button>
          </form>

          {report && (
            <article className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Decision summary</p>
                  <h2 className="mt-1 text-2xl font-bold text-slate-900">{report.title}</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Generated {new Date(report.generatedAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download size={17} />
                  Download JSON
                </button>
              </div>

              {report.description && <p className="text-sm leading-6 text-slate-600">{report.description}</p>}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <ReportStat label="Options" value={report.optionCount} />
                <ReportStat label="Polls" value={report.pollCount} />
                <ReportStat label="Votes" value={report.totalVotes} />
                <ReportStat label="Comments" value={report.discussionComments} />
              </div>
              <div className="space-y-3">
                <h3 className="font-bold text-slate-900">Poll results</h3>
                {report.polls.length ? report.polls.map((poll) => (
                  <div key={poll.pollId} className="rounded-xl bg-slate-50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-slate-900">{poll.question}</p>
                      <span className="text-xs text-slate-500">
                        {poll.active ? "Open" : "Closed"} · {poll.totalVotes} votes
                      </span>
                    </div>
                    {poll.averageRating !== null && (
                      <p className="mt-2 text-sm text-slate-600">Average rating: {poll.averageRating} / 5</p>
                    )}
                    {poll.options.map((option) => (
                      <p key={option.optionId} className="mt-2 flex justify-between gap-3 text-sm text-slate-600">
                        <span>{option.label}</span>
                        <span>{option.votes} · {option.percentage}%</span>
                      </p>
                    ))}
                  </div>
                )) : (
                  <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">This board has no polls yet.</p>
                )}
              </div>
            </article>
          )}
        </>
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">
          <FileText size={40} className="mx-auto text-emerald-700" />
          <h2 className="mt-4 text-xl font-bold text-slate-900">No decision boards yet</h2>
          <p className="mt-2 text-sm text-slate-500">Create a board before generating a report.</p>
        </div>
      )}
    </section>
  );
}

function ReportStat({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

export default Reports;
