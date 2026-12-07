import { useEffect, useState } from "react";
import { Check, Flag, RefreshCw, ShieldAlert, Trash2 } from "lucide-react";
import { useAuth } from "../../auth/useAuth.js";
import {
  listModerationReports,
  reviewModerationReport,
} from "../../services/decisionApi.js";

const filters = [
  { value: "OPEN", label: "Needs review" },
  { value: "DISMISSED", label: "Dismissed" },
  { value: "REMOVED", label: "Content removed" },
  { value: "ALL", label: "All reports" },
];

function ModerationReports() {
  const { token } = useAuth();
  const [status, setStatus] = useState("OPEN");
  const [reports, setReports] = useState([]);
  const [loadedRequestKey, setLoadedRequestKey] = useState("");
  const [busyReportId, setBusyReportId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const requestKey = `${token}:${status}:${reloadKey}`;
  const loading = loadedRequestKey !== requestKey;

  useEffect(() => {
    let active = true;
    listModerationReports(token, status === "ALL" ? undefined : status)
      .then((items) => {
        if (active) {
          setReports(items);
          setError("");
          setLoadedRequestKey(requestKey);
        }
      })
      .catch((requestError) => {
        if (active) {
          setReports([]);
          setError(requestError.message);
          setLoadedRequestKey(requestKey);
        }
      });

    return () => {
      active = false;
    };
  }, [token, status, reloadKey, requestKey]);

  async function handleReview(report, action) {
    if (
      action === "REMOVE_CONTENT"
      && !window.confirm("Remove this comment and its replies? This cannot be undone.")
    ) {
      return;
    }

    setBusyReportId(report.id);
    setError("");
    setNotice("");
    try {
      const updated = await reviewModerationReport(token, report.id, action);
      setReports((current) => status === "ALL" || updated.status === status
        ? current.map((item) => item.id === updated.id ? updated : item)
        : current.filter((item) => item.id !== updated.id));
      setNotice(action === "REMOVE_CONTENT"
        ? "The comment and its replies were removed."
        : "The report was dismissed.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyReportId(null);
    }
  }

  return (
    <section className="min-h-full space-y-7 pb-8">
      <div className="dh-section-banner flex flex-wrap items-center justify-between gap-4 rounded-3xl p-7 text-white shadow-xl sm:p-9">
        <div>
          <p className="text-sm font-medium">MODERATOR WORKSPACE / REPORTS</p>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Content moderation</h1>
          <p className="mt-2 text-sm">Review reports about discussion comments and take action.</p>
        </div>
        <label className="text-sm font-semibold text-white">
          Filter
          <select
            aria-label="Filter moderation reports"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="mt-2 block min-w-48 rounded-xl border border-white/40 bg-white px-4 py-3 text-slate-800"
          >
            {filters.map((filter) => (
              <option key={filter.value} value={filter.value}>{filter.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          {reports.length} report{reports.length === 1 ? "" : "s"}
        </p>
        <button
          type="button"
          onClick={() => setReloadKey((current) => current + 1)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {notice}
        </p>
      )}
      {loading ? (
        <p role="status" className="rounded-2xl bg-white p-8 text-center text-slate-500">
          Loading reports...
        </p>
      ) : reports.length ? (
        <div className="space-y-4">
          {reports.map((report) => (
            <article key={report.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold uppercase text-amber-800">
                      <Flag size={13} />
                      {report.reason.replaceAll("_", " ")}
                    </span>
                    <StatusBadge status={report.status} />
                  </div>
                  <h2 className="mt-3 text-lg font-bold text-slate-900">{report.decisionTitle}</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Reported by {report.reporterName} · {new Date(report.createdAt).toLocaleString()}
                  </p>
                </div>
                <ShieldAlert className="text-amber-600" size={22} />
              </div>

              <div className="mt-4 rounded-xl border-l-4 border-amber-300 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Comment by {report.commentAuthorName}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                  {report.commentText}
                </p>
              </div>
              {report.details && (
                <div className="mt-3 rounded-xl bg-amber-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Reporter details</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{report.details}</p>
                </div>
              )}
              {report.reviewerName && (
                <p className="mt-3 text-xs text-slate-500">
                  Reviewed by {report.reviewerName}
                  {report.reviewedAt ? ` · ${new Date(report.reviewedAt).toLocaleString()}` : ""}
                </p>
              )}

              {report.status === "OPEN" && (
                <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    disabled={busyReportId === report.id}
                    onClick={() => handleReview(report, "DISMISS")}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
                  >
                    <Check size={16} />
                    Dismiss report
                  </button>
                  <button
                    type="button"
                    disabled={busyReportId === report.id}
                    onClick={() => handleReview(report, "REMOVE_CONTENT")}
                    className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    <Trash2 size={16} />
                    {busyReportId === report.id ? "Updating..." : "Remove comment"}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">
          <ShieldAlert size={40} className="mx-auto text-slate-400" />
          <h2 className="mt-4 text-xl font-bold text-slate-900">No reports in this view</h2>
          <p className="mt-2 text-sm text-slate-500">
            New comment reports will appear here for moderator review.
          </p>
        </div>
      )}
    </section>
  );
}

function StatusBadge({ status }) {
  const style = status === "OPEN"
    ? "bg-amber-50 text-amber-800"
    : status === "REMOVED"
      ? "bg-red-50 text-red-700"
      : "bg-slate-100 text-slate-600";

  return (
    <span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${style}`}>
      {status.toLowerCase()}
    </span>
  );
}

export default ModerationReports;
