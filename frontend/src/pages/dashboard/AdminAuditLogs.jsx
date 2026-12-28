import React, { useState, useEffect, useMemo } from "react";
import {
  Activity,
  BarChart3,
  List,
  RefreshCw,
  Trash2,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  ShieldAlert,
} from "lucide-react";

const SEED_AUDIT_ENTRIES = [
  {
    entryId: 101,
    recordedAt: "2026-12-28T16:12:30",
    level: "INFO",
    initiator: "admin@test.com",
    sourceZone: "INTERNAL",
    endpointMethod: "AdminAuditLogController.getLogs()",
    actionSummary: "Method getLogs() executed successfully",
    rawPayload: '{ "severity": "ALL", "timeWindow": "30D", "page": 0 }',
  },
  {
    entryId: 102,
    recordedAt: "2026-12-28T15:54:11",
    level: "INFO",
    initiator: "abcd@gmail.com",
    sourceZone: "INTERNAL",
    endpointMethod: "ReportController.resolveReport()",
    actionSummary: "Report #5 marked RESOLVED by community creator",
    rawPayload: '{ "reportId": 5, "status": "RESOLVED", "target": "DISCUSSION" }',
  },
  {
    entryId: 103,
    recordedAt: "2026-12-28T15:20:04",
    level: "WARN",
    initiator: "test1@gmail.com",
    sourceZone: "INTERNAL",
    endpointMethod: "DiscussionController.flagDiscussion()",
    actionSummary: "Content flagged under System Design Guild",
    rawPayload: '{ "discussionId": 5, "reason": "Spam or misleading content" }',
  },
  {
    entryId: 104,
    recordedAt: "2026-12-27T11:45:19",
    level: "ERROR",
    initiator: "SYSTEM",
    sourceZone: "INTERNAL",
    endpointMethod: "NotificationService.dispatch()",
    actionSummary: "Failed to deliver email webhook (timeout)",
    rawPayload: '{ "retryCount": 2, "error": "SocketTimeoutException" }',
  },
];

const SEVERITY_BADGE_MAP = {
  INFO: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  WARN: "bg-amber-50 text-amber-700 border border-amber-200",
  ERROR: "bg-rose-50 text-rose-700 border border-rose-200",
};

export default function AdminAuditLogs() {
  const [activeTab, setActiveTab] = useState("stream"); // "stream" | "analytics"
  const [selectedSeverity, setSelectedSeverity] = useState("ALL");
  const [selectedWindow, setSelectedWindow] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [auditEntries, setAuditEntries] = useState(SEED_AUDIT_ENTRIES);
  const [expandedRowId, setExpandedRowId] = useState(null);
  const [isScanning, setIsScanning] = useState(false);

  const loadAuditEntries = async () => {
    setIsScanning(true);
    try {
      const query = new URLSearchParams({
        severity: selectedSeverity,
        timeWindow: selectedWindow,
        page: String(currentPage),
        size: String(rowsPerPage),
      });
      const response = await fetch(`/api/admin/logs?${query.toString()}`);
      if (!response.ok) throw new Error("API unavailable");
      const payload = await response.json();
      setAuditEntries(payload.content ?? payload);
    } catch {
      setAuditEntries(SEED_AUDIT_ENTRIES);
    } finally {
      setIsScanning(false);
    }
  };

  useEffect(() => {
    loadAuditEntries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSeverity, selectedWindow, currentPage, rowsPerPage]);

  const handlePurgeOldLogs = async () => {
    const confirmed = window.confirm(
      "Purge audit logs older than 30 days? This action cannot be undone."
    );
    if (!confirmed) return;

    try {
      await fetch("/api/admin/logs/purge?olderThanDays=30", { method: "DELETE" });
    } catch {
      // Fallback safely when API is not running
    }
    loadAuditEntries();
  };

  const visibleEntries = useMemo(() => {
    return auditEntries.filter((entry) =>
      selectedSeverity === "ALL" ? true : entry.level === selectedSeverity
    );
  }, [auditEntries, selectedSeverity]);

  const telemetrySummary = useMemo(() => {
    const levelCounts = { INFO: 0, WARN: 0, ERROR: 0 };
    const moduleTallies = {};
    const actorTallies = {};

    visibleEntries.forEach((entry) => {
      levelCounts[entry.level] = (levelCounts[entry.level] || 0) + 1;
      moduleTallies[entry.endpointMethod] =
        (moduleTallies[entry.endpointMethod] || 0) + 1;
      actorTallies[entry.initiator] = (actorTallies[entry.initiator] || 0) + 1;
    });

    const topModules = Object.entries(moduleTallies)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const topActors = Object.entries(actorTallies)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return {
      totalCount: visibleEntries.length,
      levelCounts,
      topModules,
      topActors,
    };
  }, [visibleEntries]);

  return (
    <div className="space-y-6 p-6">
      {/* Header + View Switch */}
      <div className="flex flex-col gap-4 rounded-2xl bg-gradient-to-r from-[#3b0a3e] via-[#5d1546] to-[#d95b43] p-6 text-white shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-6 w-6" />
            <h1 className="text-2xl font-bold">
              Enterprise Audit &amp; Security Telemetry
            </h1>
          </div>
          <p className="mt-1 text-sm text-white/80">
            Monitor platform security, API execution, and moderation activity.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl bg-white/10 p-1">
          <button
            onClick={() => setActiveTab("stream")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold tracking-wide transition ${
              activeTab === "stream"
                ? "bg-white text-[#3b0a3e] shadow"
                : "text-white hover:bg-white/10"
            }`}
          >
            <List className="h-4 w-4" />
            AUDIT STREAM
          </button>
          <button
            onClick={() => setActiveTab("analytics")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold tracking-wide transition ${
              activeTab === "analytics"
                ? "bg-white text-[#3b0a3e] shadow"
                : "text-white hover:bg-white/10"
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            ANALYTICS VISUALS
          </button>
        </div>
      </div>

      {/* Filter & Action Bar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-end md:justify-between">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Severity Status
            </label>
            <select
              value={selectedSeverity}
              onChange={(e) => {
                setSelectedSeverity(e.target.value);
                setCurrentPage(0);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#5d1546]"
            >
              <option value="ALL">ALL LEVELS</option>
              <option value="INFO">INFO</option>
              <option value="WARN">WARN</option>
              <option value="ERROR">ERROR</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Time Window
            </label>
            <select
              value={selectedWindow}
              onChange={(e) => {
                setSelectedWindow(e.target.value);
                setCurrentPage(0);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#5d1546]"
            >
              <option value="ALL">ALL TIME HISTORY</option>
              <option value="24H">LAST 24 HOURS</option>
              <option value="7D">LAST 7 DAYS</option>
              <option value="30D">LAST 30 DAYS</option>
              <option value="90D">LAST 90 DAYS</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadAuditEntries}
            className="flex items-center gap-2 rounded-xl bg-[#3b0a3e] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-[#5d1546]"
          >
            <RefreshCw
              className={`h-4 w-4 ${isScanning ? "animate-spin" : ""}`}
            />
            SCAN
          </button>
          <button
            onClick={handlePurgeOldLogs}
            className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-rose-700 transition hover:bg-rose-100"
          >
            <Trash2 className="h-4 w-4" />
            PURGE DATA
          </button>
        </div>
      </div>

      {/* View 1: AUDIT STREAM */}
      {activeTab === "stream" ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Actor / Network</th>
                  <th className="px-4 py-3">Module Endpoint</th>
                  <th className="px-4 py-3">Operation Signature</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleEntries.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      No audit logs found for the selected filters.
                    </td>
                  </tr>
                ) : (
                  visibleEntries.map((entry) => {
                    const isExpanded = expandedRowId === entry.entryId;
                    return (
                      <React.Fragment key={entry.entryId}>
                        <tr className="hover:bg-slate-50/70">
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                            <div className="flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5 text-slate-400" />
                              {new Date(entry.recordedAt).toLocaleString()}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                SEVERITY_BADGE_MAP[entry.level] ||
                                "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {entry.level}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-800">
                              {entry.initiator}
                            </div>
                            <div className="flex items-center gap-1 text-xs text-slate-500">
                              <Globe className="h-3 w-3" />
                              {entry.sourceZone || "INTERNAL"}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-[#5d1546]">
                            {entry.endpointMethod}
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            {entry.actionSummary}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() =>
                                setExpandedRowId(
                                  isExpanded ? null : entry.entryId
                                )
                              }
                              className="inline-flex rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                            >
                              {isExpanded ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                            </button>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-slate-50">
                            <td colSpan={6} className="px-6 py-3">
                              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                Payload Details
                              </div>
                              <pre className="mt-1 overflow-x-auto rounded-lg border border-slate-200 bg-white p-3 font-mono text-xs text-slate-700">
                                {entry.rawPayload || "No payload recorded."}
                              </pre>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <div className="flex items-center gap-3">
              <span className="font-semibold">PAGE {currentPage + 1}</span>
              <select
                value={rowsPerPage}
                onChange={(e) => {
                  setRowsPerPage(Number(e.target.value));
                  setCurrentPage(0);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1"
              >
                <option value={10}>10 / pg</option>
                <option value={20}>20 / pg</option>
                <option value={50}>50 / pg</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={currentPage === 0}
                onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                PREV
              </button>
              <button
                onClick={() => setCurrentPage((p) => p + 1)}
                className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold"
              >
                NEXT
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* View 2: ANALYTICS VISUALS */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Severity Index */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-[#3b0a3e]">
                <ShieldAlert className="h-4 w-4" />
                Severity Index
              </h2>
              <span className="rounded-full bg-[#3b0a3e]/10 px-3 py-1 text-xs font-semibold text-[#3b0a3e]">
                ANALYZED: {telemetrySummary.totalCount} LOGS
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="text-2xl font-bold text-emerald-700">
                  {telemetrySummary.levelCounts.INFO}
                </div>
                <div className="text-xs font-semibold text-emerald-600">
                  INFO
                </div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div className="text-2xl font-bold text-amber-700">
                  {telemetrySummary.levelCounts.WARN}
                </div>
                <div className="text-xs font-semibold text-amber-600">WARN</div>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
                <div className="text-2xl font-bold text-rose-700">
                  {telemetrySummary.levelCounts.ERROR}
                </div>
                <div className="text-xs font-semibold text-rose-600">ERROR</div>
              </div>
            </div>
          </div>

          {/* Most Active Modules */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-[#3b0a3e]">
              Most Active Modules
            </h2>
            <div className="space-y-3">
              {telemetrySummary.topModules.map(([modName, modCount]) => (
                <div key={modName}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="truncate font-mono text-slate-700">
                      {modName}
                    </span>
                    <span className="font-semibold text-[#5d1546]">
                      {modCount}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100">
                    <div
                      className="h-2 rounded-full bg-gradient-to-r from-[#5d1546] to-[#d95b43]"
                      style={{
                        width: `${Math.max(
                          10,
                          (modCount / (telemetrySummary.totalCount || 1)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top System Actors */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-[#3b0a3e]">
              Top System Actors
            </h2>
            <div className="space-y-3">
              {telemetrySummary.topActors.map(([actorEmail, actorCount]) => (
                <div key={actorEmail}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-slate-800">
                      {actorEmail}
                    </span>
                    <span className="font-semibold text-emerald-700">
                      {actorCount} actions
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100">
                    <div
                      className="h-2 rounded-full bg-emerald-500"
                      style={{
                        width: `${Math.max(
                          10,
                          (actorCount / (telemetrySummary.totalCount || 1)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}