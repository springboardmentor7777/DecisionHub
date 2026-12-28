import { useEffect, useMemo, useState } from "react";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import { Activity, RefreshCw, ShieldAlert, Users, Workflow } from "lucide-react";
import { useAuth } from "../../auth/useAuth.js";
import { listAdminAuditLogs } from "../../services/decisionApi.js";

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
);

const severityColors = {
  INFO: "#20c997",
  WARN: "#f5a623",
  ERROR: "#fb5475",
};

const timeRanges = {
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
  ALL: null,
};

function SystemLogs() {
  const { token } = useAuth();
  const [logs, setLogs] = useState([]);
  const [severity, setSeverity] = useState("ALL");
  const [module, setModule] = useState("ALL");
  const [timeRange, setTimeRange] = useState("7d");
  const [search, setSearch] = useState("");
  const [view, setView] = useState("stream");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [now, setNow] = useState(0);

  useEffect(() => {
    let active = true;
    listAdminAuditLogs(token)
      .then((items) => {
        if (active) {
          setLogs(items);
          setNow(Date.now());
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
  }, [token, refreshKey]);

  const modules = useMemo(
    () => [...new Set(logs.map((log) => log.module).filter(Boolean))].sort(),
    [logs],
  );

  const filteredLogs = useMemo(() => {
    const cutoff = timeRanges[timeRange] === null
      ? null
      : now - timeRanges[timeRange];
    const normalizedSearch = search.trim().toLowerCase();

    return logs.filter((log) => {
      const eventTime = new Date(log.createdAt).getTime();
      const matchesTime = cutoff === null || (Number.isFinite(eventTime) && eventTime >= cutoff);
      const matchesSeverity = severity === "ALL" || log.severity === severity;
      const matchesModule = module === "ALL" || log.module === module;
      const searchableText = [
        log.actorName,
        log.actorEmail,
        log.action,
        log.module,
        log.description,
        log.ipAddress,
      ].filter(Boolean).join(" ").toLowerCase();
      return matchesTime && matchesSeverity && matchesModule
        && (!normalizedSearch || searchableText.includes(normalizedSearch));
    });
  }, [logs, module, now, search, severity, timeRange]);

  const stats = useMemo(() => ({
    events: filteredLogs.length,
    alerts: filteredLogs.filter((log) => log.severity === "WARN" || log.severity === "ERROR").length,
    modules: new Set(filteredLogs.map((log) => log.module)).size,
    actors: new Set(filteredLogs.map((log) => log.actorEmail || log.actorName)).size,
  }), [filteredLogs]);

  const chartData = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(now);
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (6 - index));
      return date;
    });
    const dailyCounts = days.map((day) => {
      const nextDay = new Date(day);
      nextDay.setDate(nextDay.getDate() + 1);
      return filteredLogs.filter((log) => {
        const time = new Date(log.createdAt).getTime();
        return time >= day.getTime() && time < nextDay.getTime();
      }).length;
    });
    const severityCounts = ["INFO", "WARN", "ERROR"].map(
      (level) => filteredLogs.filter((log) => log.severity === level).length,
    );
    const moduleCounts = modules.map(
      (name) => filteredLogs.filter((log) => log.module === name).length,
    );

    return {
      daily: {
        labels: days.map((day) => day.toLocaleDateString(undefined, { month: "short", day: "numeric" })),
        datasets: [{
          label: "Events",
          data: dailyCounts,
          borderColor: "#a78bfa",
          backgroundColor: "rgba(139, 92, 246, 0.18)",
          fill: true,
          tension: 0.35,
        }],
      },
      severity: {
        labels: ["Info", "Warning", "Error"],
        datasets: [{
          data: severityCounts,
          backgroundColor: [severityColors.INFO, severityColors.WARN, severityColors.ERROR],
          borderWidth: 0,
        }],
      },
      modules: {
        labels: modules,
        datasets: [{
          label: "Events",
          data: moduleCounts,
          backgroundColor: "#8b5cf6",
          borderRadius: 5,
        }],
      },
    };
  }, [filteredLogs, modules, now]);

  return (
    <section className="min-h-full space-y-5 rounded-2xl bg-[#0b0714] p-4 text-slate-100 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">
            Admin panel / Audit
          </p>
          <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">System Logs</h1>
          <p className="mt-1 text-sm text-slate-400">
            Review recorded administrative, decision-board and moderation activity.
          </p>
        </div>
        <button
          className="inline-flex items-center gap-2 rounded-lg border border-violet-500/40 bg-violet-500/10 px-4 py-2 text-sm font-semibold text-violet-100 hover:bg-violet-500/20 disabled:opacity-50"
          disabled={loading}
          onClick={() => {
            setError("");
            setLoading(true);
            setRefreshKey((current) => current + 1);
          }}
          type="button"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-900/70 bg-[#120c20] p-3">
        <div className="flex gap-2" role="tablist" aria-label="Log views">
          <button
            aria-selected={view === "stream"}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${view === "stream" ? "bg-violet-600 text-white" : "text-slate-400 hover:bg-white/5"}`}
            onClick={() => setView("stream")}
            role="tab"
            type="button"
          >
            Audit stream
          </button>
          <button
            aria-selected={view === "analytics"}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${view === "analytics" ? "bg-violet-600 text-white" : "text-slate-400 hover:bg-white/5"}`}
            onClick={() => setView("analytics")}
            role="tab"
            type="button"
          >
            Analytics visuals
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by severity"
            className="rounded-lg border border-violet-900 bg-[#0b0714] px-3 py-2 text-sm text-slate-200"
            onChange={(event) => setSeverity(event.target.value)}
            value={severity}
          >
            <option value="ALL">All levels</option>
            <option value="INFO">Info</option>
            <option value="WARN">Warning</option>
            <option value="ERROR">Error</option>
          </select>
          <select
            aria-label="Filter by time"
            className="rounded-lg border border-violet-900 bg-[#0b0714] px-3 py-2 text-sm text-slate-200"
            onChange={(event) => setTimeRange(event.target.value)}
            value={timeRange}
          >
            <option value="24h">Last 24 hours</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="ALL">All available</option>
          </select>
          <select
            aria-label="Filter by module"
            className="rounded-lg border border-violet-900 bg-[#0b0714] px-3 py-2 text-sm text-slate-200"
            onChange={(event) => setModule(event.target.value)}
            value={module}
          >
            <option value="ALL">All modules</option>
            {modules.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </div>
      </div>

      <label className="block">
        <span className="sr-only">Search audit events</span>
        <input
          className="w-full rounded-lg border border-violet-900/70 bg-[#120c20] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none"
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search actor, event, module or details..."
          type="search"
          value={search}
        />
      </label>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Activity} label="Recorded events" value={stats.events} />
        <StatCard icon={ShieldAlert} label="Warnings / errors" value={stats.alerts} />
        <StatCard icon={Workflow} label="Modules active" value={stats.modules} />
        <StatCard icon={Users} label="Unique actors" value={stats.actors} />
      </div>

      {error && (
        <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200" role="alert">
          {error}
        </p>
      )}

      {view === "analytics" ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <ChartCard title="Activity pulse — last 7 days">
            <Line
              aria-label="Audit events over the last seven days"
              data={chartData.daily}
              options={darkChartOptions}
            />
          </ChartCard>
          <ChartCard title="Severity index">
            {filteredLogs.length ? (
              <Doughnut
                aria-label="Audit events grouped by severity"
                data={chartData.severity}
                options={{ ...darkChartOptions, cutout: "68%" }}
              />
            ) : <EmptyState loading={loading} />}
          </ChartCard>
          <ChartCard title="Activity by module">
            {modules.length ? (
              <Bar
                aria-label="Audit events grouped by module"
                data={chartData.modules}
                options={{ ...darkChartOptions, indexAxis: "y" }}
              />
            ) : <EmptyState loading={loading} />}
          </ChartCard>
          <ChartCard title="Data coverage">
            <div className="flex h-full flex-col justify-center gap-4 text-sm text-slate-300">
              <p><span className="font-semibold text-white">{filteredLogs.length}</span> events in the selected view.</p>
              <p><span className="font-semibold text-white">{stats.actors}</span> unique actors recorded.</p>
              <p className="text-slate-500">IP addresses are not currently captured by this audit stream.</p>
            </div>
          </ChartCard>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-violet-900/70 bg-[#120c20]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet-900/70 px-4 py-3">
            <h2 className="font-semibold text-white">Audit event stream</h2>
            <span className="text-xs text-slate-400">Showing up to 250 recent records</span>
          </div>
          {loading ? (
            <p className="p-8 text-center text-sm text-slate-400" role="status">Loading audit events...</p>
          ) : filteredLogs.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-white/[0.03] text-xs uppercase tracking-wide text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Severity</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Module</th>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-violet-950">
                  {filteredLogs.map((log) => (
                    <tr className="hover:bg-violet-500/[0.04]" key={log.id}>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-400">
                        {formatTimestamp(log.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <SeverityBadge severity={log.severity} />
                      </td>
                      <td className="px-4 py-3">
                        <span className="block font-medium text-slate-200">{log.actorName || "System"}</span>
                        {log.actorEmail && <span className="text-xs text-slate-500">{log.actorEmail}</span>}
                      </td>
                      <td className="px-4 py-3 text-violet-200">{log.module}</td>
                      <td className="px-4 py-3 font-medium text-slate-200">{formatAction(log.action)}</td>
                      <td className="max-w-sm px-4 py-3 text-slate-400">{log.description || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState loading={false} />
          )}
        </div>
      )}
    </section>
  );
}

function StatCard({ icon: Icon, label, value }) {
  return (
    <article className="rounded-xl border border-violet-900/70 bg-[#120c20] p-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-400">{label}</span>
        <Icon aria-hidden="true" className="text-violet-300" size={18} />
      </div>
      <p className="mt-3 text-2xl font-bold text-white">{value}</p>
    </article>
  );
}

function ChartCard({ children, title }) {
  return (
    <section className="min-h-72 rounded-xl border border-violet-900/70 bg-[#120c20] p-4">
      <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-200">{title}</h2>
      <div className="h-56">{children}</div>
    </section>
  );
}

function EmptyState({ loading }) {
  return (
    <p className="p-8 text-center text-sm text-slate-400" role={loading ? "status" : undefined}>
      {loading ? "Loading audit data..." : "No audit events match the selected filters."}
    </p>
  );
}

function SeverityBadge({ severity }) {
  const level = severityColors[severity] ? severity : "INFO";
  return (
    <span
      className="rounded-full px-2.5 py-1 text-[11px] font-bold"
      style={{ backgroundColor: `${severityColors[level]}20`, color: severityColors[level] }}
    >
      {level}
    </span>
  );
}

function formatAction(action = "") {
  return action.replaceAll("_", " ").toLowerCase().split(" ")
    .map((word) => word.replace(/^\w/, (letter) => letter.toUpperCase()))
    .join(" ");
}

function formatTimestamp(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown time" : date.toLocaleString();
}

const darkChartOptions = {
  maintainAspectRatio: false,
  plugins: {
    legend: { labels: { color: "#cbd5e1" } },
    tooltip: { enabled: true },
  },
  scales: {
    x: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(148, 163, 184, 0.12)" } },
    y: { beginAtZero: true, ticks: { color: "#94a3b8", precision: 0 }, grid: { color: "rgba(148, 163, 184, 0.12)" } },
  },
};

export default SystemLogs;
