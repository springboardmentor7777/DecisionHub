import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import useAuth from "../../hooks/useAuth";
import adminApi, { ROLES, roleLabel } from "../../api/admin";
import moderationApi from "../../api/moderation";
import boardsApi from "../../api/boards";
import communitiesApi from "../../api/communities";
import CommunityMembersModal from "../communities/CommunityMembersModal";
import { ChartCanvas } from "../analytics/ChartCanvas";
import { PopularCategoriesPanel } from "../analytics/DashboardAnalytics";
import { reasonLabel } from "../../api/reports";
import Alert from "../common/Alert";
import Spinner from "../common/Spinner";

/**
 * Views for the administrator and moderator dashboards. Every list and every action here calls a
 * real backend endpoint (/api/admin/**, /api/moderation/**, /api/boards/public).
 */

const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const field =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";
const primaryButton =
  "rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50";
const secondaryButton =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const dangerButton =
  "rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50";
const row =
  "flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3";

const formatDate = (value) => (value ? new Date(value).toLocaleString() : "");
const humanize = (code) => {
  const text = String(code || "")
    .toLowerCase()
    .replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const BADGE_TONES = {
  slate: "bg-slate-100 text-slate-700",
  green: "bg-emerald-50 text-emerald-700",
  red: "bg-red-50 text-red-700",
  amber: "bg-amber-50 text-amber-800",
  indigo: "bg-indigo-50 text-indigo-700",
};
const Badge = ({ tone = "slate", children }) => (
  <span
    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${BADGE_TONES[tone]}`}
  >
    {children}
  </span>
);

const STATUS_TONE = { PENDING: "amber", RESOLVED: "green", DISMISSED: "slate" };

// ---------- small hooks and layout helpers ----------

/** Loads data once and again whenever `key` changes or reload() is called. */
function useLoad(loader, key = "") {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    let active = true;
    setLoading(true);
    loaderRef
      .current()
      .then((result) => {
        if (active) {
          setData(result);
          setError("");
        }
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tick, key]);

  const reload = useCallback(() => setTick((value) => value + 1), []);
  return { data, loading, error, reload };
}

function useDebounced(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Runs a mutation, shows its outcome, and refreshes the list afterwards. */
function useActions(reload) {
  const [notice, setNotice] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const run = async (id, action, successMessage) => {
    setBusyId(id);
    setNotice(null);
    try {
      await action();
      if (successMessage) setNotice({ type: "success", text: successMessage });
    } catch (actionError) {
      setNotice({ type: "error", text: actionError.message });
    } finally {
      setBusyId(null);
      reload();
    }
  };

  const noticeNode = notice ? (
    <Alert type={notice.type} className="mb-4">
      {notice.text}
    </Alert>
  ) : null;
  return { run, busyId, noticeNode };
}

function Async({ state, children }) {
  if (state.data === null && state.loading) {
    return (
      <div className="flex justify-center py-10">
        <Spinner size="lg" className="text-indigo-600" />
      </div>
    );
  }
  if (state.data === null && state.error)
    return <Alert type="error">{state.error}</Alert>;
  return (
    <>
      {state.error && (
        <Alert type="error" className="mb-4">
          {state.error}
        </Alert>
      )}
      {state.data !== null && children(state.data)}
    </>
  );
}

function Section({ title, subtitle, action, children }) {
  return (
    <section className={panel}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{title}</h2>
          {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

const Empty = ({ children }) => (
  <p className="py-8 text-center text-sm text-slate-500">{children}</p>
);

function StatCards({ items }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className={panel}>
          <p className="text-sm text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
        </div>
      ))}
    </div>
  );
}

// ---------- administrator views ----------

/** mode="status": enable or disable accounts. mode="roles": change roles. */
export function UsersView({ mode }) {
  const { user: me } = useAuth();
  const isRoles = mode === "roles";
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const search = useDebounced(query.trim(), 300);
  const state = useLoad(
    () => adminApi.listUsers({ role: roleFilter, q: search }),
    `${roleFilter}|${search}`,
  );
  const { run, busyId, noticeNode } = useActions(state.reload);

  const changeRole = (target, role) => {
    if (role === target.role) return;
    if (
      !window.confirm(
        `Change ${target.displayName} from ${roleLabel(target.role)} to ${roleLabel(role)}?`,
      )
    )
      return;
    run(
      target.id,
      () => adminApi.updateRole(target.id, role),
      `${target.displayName} is now ${roleLabel(role)}.`,
    );
  };

  const toggleEnabled = (target) => {
    const enable = !target.enabled;
    const question = enable
      ? `Enable ${target.displayName}'s account?`
      : `Disable ${target.displayName}'s account? They will be signed out and cannot log in until you enable it again.`;
    if (!window.confirm(question)) return;
    run(
      target.id,
      () => adminApi.setEnabled(target.id, enable),
      `${target.displayName}'s account was ${enable ? "enabled" : "disabled"}.`,
    );
  };

  return (
    <Section
      title={isRoles ? "Role management" : "User management"}
      subtitle={
        isRoles
          ? "Promote users to moderator or administrator. You cannot change your own role."
          : "Disabled accounts cannot log in. You cannot disable your own account."
      }
      action={
        <div className="flex flex-wrap gap-2">
          <input
            className={`${field} w-56`}
            placeholder="Search name or email..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search users"
          />
          <select
            className={field}
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            aria-label="Filter by role"
          >
            <option value="">All roles</option>
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {roleLabel(role)}
              </option>
            ))}
          </select>
        </div>
      }
    >
      {noticeNode}
      <Async state={state}>
        {(users) =>
          users.length ? (
            <div className="space-y-3">
              {users.map((account) => {
                const isMe = String(account.id) === String(me?.id);
                const busy = busyId === account.id;
                return (
                  <div key={account.id} className={row}>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {account.displayName}
                        {isMe && (
                          <span className="ml-2 text-xs font-medium text-slate-500">
                            (you)
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {account.email}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <Badge
                          tone={account.role === "USER" ? "slate" : "indigo"}
                        >
                          {roleLabel(account.role)}
                        </Badge>
                        <Badge tone={account.enabled ? "green" : "red"}>
                          {account.enabled ? "Active" : "Disabled"}
                        </Badge>
                        <span>Joined {formatDate(account.createdAt)}</span>
                      </p>
                    </div>
                    {isRoles ? (
                      <select
                        className={field}
                        value={account.role}
                        disabled={isMe || busy}
                        aria-label={`Role for ${account.displayName}`}
                        onChange={(event) =>
                          changeRole(account, event.target.value)
                        }
                      >
                        {ROLES.map((role) => (
                          <option key={role} value={role}>
                            {roleLabel(role)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <button
                        type="button"
                        className={
                          account.enabled ? dangerButton : secondaryButton
                        }
                        disabled={isMe || busy}
                        onClick={() => toggleEnabled(account)}
                      >
                        {account.enabled ? "Disable user" : "Enable user"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <Empty>No users match your filters.</Empty>
          )
        }
      </Async>
    </Section>
  );
}

const WINDOWS = [
  ["All time history", 0],
  ["Last 24 hours", 1],
  ["Last 7 days", 7],
  ["Last 30 days", 30],
];
const SEVERITY = {
  INFO: ["#1f726b", "bg-emerald-50 text-emerald-700"],
  WARN: ["#e9a014", "bg-amber-50 text-amber-700"],
  ERROR: ["#c2410c", "bg-red-50 text-red-700"],
};
const control =
  "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold disabled:opacity-40";
const tally = (entries, key) =>
  entries.reduce(
    (map, entry) => map.set(key(entry), (map.get(key(entry)) || 0) + 1),
    new Map(),
  );

function LogChart({ title, type, counts, color, horizontal }) {
  const labels = [...counts.keys()];
  const values = [...counts.values()];
  return (
    <Section title={title}>
      <ChartCanvas
        type={type}
        label={title}
        rows={labels.map((label, i) => [label, values[i]])}
        data={{
          labels,
          datasets: [
            {
              label: "Entries",
              data: values,
              backgroundColor: color,
              borderColor: type === "line" ? color : undefined,
            },
          ],
        }}
        options={
          type === "doughnut"
            ? {}
            : {
                indexAxis: horizontal ? "y" : "x",
                plugins: { legend: { display: false } },
              }
        }
      />
    </Section>
  );
}

function LogExplorer({ entries, onScan, onPurge }) {
  const [tab, setTab] = useState("stream");
  const [severity, setSeverity] = useState("");
  const [days, setDays] = useState(0);
  const [newest, setNewest] = useState(true);
  const [size, setSize] = useState(20);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);

  const found = entries.filter(
    (e) =>
      (!severity || e.severity === severity) &&
      (!days || Date.now() - new Date(e.createdAt) <= days * 86400000),
  );
  const sorted = newest ? found : [...found].reverse();
  const pages = Math.max(1, Math.ceil(sorted.length / size));
  const current = Math.min(page, pages);
  const top = (key) =>
    new Map([...tally(found, key)].sort((a, b) => b[1] - a[1]).slice(0, 5));
  const levels = tally(found, (e) => e.severity);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        {[
          ["stream", "Audit stream"],
          ["charts", "Analytics visuals"],
        ].map(([id, name]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`${control} ${tab === id ? "!bg-indigo-600 text-white" : ""}`}
          >
            {name}
          </button>
        ))}
        <label className="ml-auto text-xs font-semibold text-slate-500">
          Severity status
          <br />
          <select
            className={control}
            value={severity}
            onChange={(e) => {
              setSeverity(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All levels</option>
            {Object.keys(SEVERITY).map((level) => (
              <option key={level}>{level}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-500">
          Time window
          <br />
          <select
            className={control}
            value={days}
            onChange={(e) => {
              setDays(Number(e.target.value));
              setPage(1);
            }}
          >
            {WINDOWS.map(([name, value]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={control} onClick={onScan}>
          Scan
        </button>
        <button
          type="button"
          className={`${control} text-red-600`}
          onClick={onPurge}
        >
          Purge data
        </button>
      </div>

      {tab === "charts" ? (
        found.length ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <LogChart
              title="Traffic pulse"
              type="line"
              color="#4f46e5"
              counts={tally([...found].reverse(), (e) =>
                new Date(e.createdAt).toLocaleDateString(),
              )}
            />
            <LogChart
              title={`Severity index (${found.length} total)`}
              type="doughnut"
              counts={levels}
              color={[...levels.keys()].map((level) => SEVERITY[level][0])}
            />
            <LogChart
              title="Most active modules"
              type="bar"
              color="#4f46e5"
              counts={top((e) => e.module)}
            />
            <LogChart
              title="Top system actors"
              type="bar"
              color="#1f726b"
              horizontal
              counts={top((e) => e.actorEmail)}
            />
          </div>
        ) : (
          <Empty>No entries match these filters.</Empty>
        )
      ) : (
        <Section title="Audit log" subtitle={`${found.length} entries match`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-2">
                    <button type="button" onClick={() => setNewest(!newest)}>
                      Timestamp {newest ? "↓" : "↑"}
                    </button>
                  </th>
                  <th className="p-2">Severity</th>
                  <th className="p-2">Actor / network</th>
                  <th className="p-2">Module</th>
                  <th className="p-2">Operation</th>
                </tr>
              </thead>
              <tbody>
                {sorted.slice((current - 1) * size, current * size).map((e) => (
                  <tr
                    key={e.id}
                    className="cursor-pointer border-t border-slate-200 align-top"
                    onClick={() => setOpen(open === e.id ? null : e.id)}
                  >
                    <td className="whitespace-nowrap p-2">
                      {formatDate(e.createdAt)}
                    </td>
                    <td className="p-2">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-bold ${SEVERITY[e.severity][1]}`}
                      >
                        {e.severity}
                      </span>
                    </td>
                    <td className="p-2">
                      {e.actorEmail}
                      <br />
                      <span className="text-xs text-slate-500">
                        {e.ipAddress || "Not recorded"}
                      </span>
                    </td>
                    <td className="p-2 font-semibold text-indigo-600">
                      {e.module}
                    </td>
                    <td className="max-w-md p-2">
                      <button
                        type="button"
                        aria-expanded={open === e.id}
                        className={`block w-full text-left ${open === e.id ? "break-words" : "truncate"}`}
                      >
                        {e.action === "API_REQUEST"
                          ? e.details
                          : `${humanize(e.action)}: ${e.details}`}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center gap-3 text-sm">
            <span>
              Page {current} of {pages}
            </span>
            <select
              aria-label="Rows per page"
              className={control}
              value={size}
              onChange={(e) => {
                setSize(Number(e.target.value));
                setPage(1);
              }}
            >
              {[10, 20, 50].map((n) => (
                <option key={n} value={n}>
                  {n} / page
                </option>
              ))}
            </select>
            <button
              type="button"
              className={`${control} ml-auto`}
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
            >
              Prev
            </button>
            <button
              type="button"
              className={control}
              disabled={current === pages}
              onClick={() => setPage(current + 1)}
            >
              Next
            </button>
          </div>
        </Section>
      )}
    </div>
  );
}

export function AuditLogView() {
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const purge = async () => {
    if (
      !window.confirm(
        "Delete all request logs? Role changes, removals and report decisions are kept.",
      )
    )
      return;
    try {
      await adminApi.purgeLogs();
      setError("");
      setVersion((v) => v + 1);
    } catch (failure) {
      setError(failure.message);
    }
  };
  return (
    <>
      {error && (
        <p role="alert" className="mb-3 text-sm text-red-600">
          {error}
        </p>
      )}
      <LogLoader
        key={version}
        onScan={() => setVersion((v) => v + 1)}
        onPurge={purge}
      />
    </>
  );
}

function LogLoader(props) {
  const state = useLoad(() => adminApi.auditLogs());
  // Fill in fields that an older backend does not send, so the screen still renders.
  const complete = (entry) => ({
    ...entry,
    severity: SEVERITY[entry.severity] ? entry.severity : "INFO",
    module: entry.module || entry.targetType,
  });
  return (
    <Async state={state}>
      {(entries) => <LogExplorer entries={entries.map(complete)} {...props} />}
    </Async>
  );
}

export function AdminOverview() {
  const state = useLoad(() =>
    Promise.all([
      adminApi.listUsers(),
      moderationApi.reports("PENDING"),
      adminApi
        .auditLogs()
        .then((logs) => logs.filter((entry) => entry.action !== "API_REQUEST")),
    ]),
  );
  return (
    <Async state={state}>
      {([users, pending, logs]) => (
        <>
          <StatCards
            items={[
              ["Total users", users.length],
              [
                "Active users",
                users.filter((account) => account.enabled).length,
              ],
              [
                "Moderators and admins",
                users.filter((account) => account.role !== "USER").length,
              ],
              ["Pending reports", pending.length],
            ]}
          />
          <PopularCategoriesPanel />
          <Section
            title="Recent activity"
            subtitle="Latest audited actions on the platform."
          >
            {logs.length ? (
              <div className="space-y-3">
                {logs.slice(0, 6).map((entry) => (
                  <div key={entry.id} className={row}>
                    <div className="min-w-0">
                      <p className="font-semibold">{humanize(entry.action)}</p>
                      <p className="break-words text-xs text-slate-500">
                        {entry.details}
                      </p>
                    </div>
                    <p className="text-xs text-slate-500">
                      {formatDate(entry.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <Empty>No activity yet.</Empty>
            )}
          </Section>
        </>
      )}
    </Async>
  );
}

// ---------- shared by administrators and moderators ----------

/** Public boards, with removal. (Private boards are never visible to moderators.) */
export function PublicBoardsView() {
  const [search, setSearch] = useState("");
  const state = useLoad(() => boardsApi.listPublic());
  const { run, busyId, noticeNode } = useActions(state.reload);

  const removeBoard = (board) => {
    if (
      !window.confirm(
        `Remove "${board.title}"? Its votes and comments will be deleted and the owner will be notified.`,
      )
    )
      return;
    run(
      board.id,
      () => moderationApi.deleteBoard(board.id),
      `"${board.title}" was removed.`,
    );
  };

  return (
    <Section
      title="Public decision boards"
      subtitle="Remove boards that break the community guidelines."
      action={
        <input
          className={`${field} w-56`}
          placeholder="Search boards..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search boards"
        />
      }
    >
      {noticeNode}
      <Async state={state}>
        {(boards) => {
          const needle = search.trim().toLowerCase();
          const visible = boards.filter(
            (board) =>
              !needle ||
              `${board.title} ${board.ownerName || ""}`
                .toLowerCase()
                .includes(needle),
          );
          return visible.length ? (
            <div className="space-y-3">
              {visible.map((board) => (
                <div key={board.id} className={row}>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{board.title}</p>
                    <p className="text-xs text-slate-500">
                      {board.category} · by {board.ownerName || "a member"}
                      {board.communityName
                        ? ` · ${board.communityName}`
                        : ""} · {formatDate(board.createdAt)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Link
                      className={secondaryButton}
                      to={`/boards/${board.id}`}
                    >
                      Open
                    </Link>
                    <button
                      type="button"
                      className={dangerButton}
                      disabled={busyId === board.id}
                      onClick={() => removeBoard(board)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty>No public boards found.</Empty>
          );
        }}
      </Async>
    </Section>
  );
}

// ---------- moderator views ----------

export function CommentsView() {
  const state = useLoad(() => moderationApi.comments());
  const { run, busyId, noticeNode } = useActions(state.reload);

  const removeComment = (comment) => {
    if (
      !window.confirm(
        "Remove this comment? Any replies to it are removed too, and the author is notified.",
      )
    )
      return;
    run(
      comment.id,
      () => moderationApi.deleteComment(comment.id),
      "Comment removed.",
    );
  };

  return (
    <Section
      title="Recent comments"
      subtitle="The 50 most recent comments on public boards."
    >
      {noticeNode}
      <Async state={state}>
        {(comments) =>
          comments.length ? (
            <div className="space-y-3">
              {comments.map((comment) => (
                <div key={comment.id} className={row}>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-500">
                      {comment.authorName} on{" "}
                      <Link
                        className="font-semibold text-indigo-700 hover:underline"
                        to={`/boards/${comment.boardId}#comment-${comment.id}`}
                      >
                        {comment.boardTitle}
                      </Link>
                      {comment.parentId ? " (reply)" : ""} ·{" "}
                      {formatDate(comment.createdAt)}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm">
                      {comment.content}
                    </p>
                  </div>
                  <button
                    type="button"
                    className={dangerButton}
                    disabled={busyId === comment.id}
                    onClick={() => removeComment(comment)}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <Empty>No comments to review.</Empty>
          )
        }
      </Async>
    </Section>
  );
}

/** mode="pending": the review queue. mode="history": reports that have been decided. */
export function ReportsView({ mode }) {
  const pending = mode === "pending";
  const state = useLoad(
    () => moderationApi.reports(pending ? "PENDING" : undefined),
    mode,
  );
  const { run, busyId, noticeNode } = useActions(state.reload);

  const removeContent = (report) => {
    const what = report.targetType === "COMMENT" ? "comment" : "board";
    if (
      !window.confirm(
        `Remove this ${what}? The owner is notified and this report is closed.`,
      )
    )
      return;
    run(
      report.id,
      () =>
        report.targetType === "COMMENT"
          ? moderationApi.deleteComment(report.targetId)
          : moderationApi.deleteBoard(report.targetId),
      `The ${what} was removed and the report closed.`,
    );
  };

  const decide = (report, status) =>
    run(
      report.id,
      () => moderationApi.reviewReport(report.id, { status }),
      status === "RESOLVED"
        ? "Report marked as resolved."
        : "Report dismissed.",
    );

  return (
    <Section
      title={pending ? "Reported content" : "Report history"}
      subtitle={
        pending
          ? "Reports from users, newest first."
          : "Reports that moderators have already decided."
      }
    >
      {noticeNode}
      <Async state={state}>
        {(all) => {
          const reports = pending
            ? all
            : all.filter((report) => report.status !== "PENDING");
          return reports.length ? (
            <div className="space-y-3">
              {reports.map((report) => (
                <article
                  key={report.id}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="indigo">
                      {report.targetType === "COMMENT" ? "Comment" : "Board"}
                    </Badge>
                    <Badge tone="red">{reasonLabel(report.reason)}</Badge>
                    {!pending && (
                      <Badge tone={STATUS_TONE[report.status]}>
                        {humanize(report.status)}
                      </Badge>
                    )}
                    <span className="text-xs text-slate-500">
                      Report #{report.id}
                    </span>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm">
                    {report.targetSummary}
                  </p>
                  {report.details && (
                    <p className="mt-2 text-xs text-slate-500">
                      Reporter's note: {report.details}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-slate-500">
                    Reported by {report.reporterName} ·{" "}
                    {formatDate(report.createdAt)}
                  </p>
                  {!pending && (
                    <p className="mt-1 text-xs text-slate-500">
                      {humanize(report.status)} by {report.reviewedBy} ·{" "}
                      {formatDate(report.reviewedAt)}
                      {report.reviewNote ? ` · ${report.reviewNote}` : ""}
                    </p>
                  )}
                  {pending && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        className={secondaryButton}
                        to={
                          report.targetType === "COMMENT"
                            ? `/boards/${report.boardId}#comment-${report.targetId}`
                            : `/boards/${report.boardId}`
                        }
                      >
                        View
                      </Link>
                      <button
                        type="button"
                        className={dangerButton}
                        disabled={busyId === report.id}
                        onClick={() => removeContent(report)}
                      >
                        Remove content
                      </button>
                      <button
                        type="button"
                        className={secondaryButton}
                        disabled={busyId === report.id}
                        onClick={() => decide(report, "DISMISSED")}
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        className={primaryButton}
                        disabled={busyId === report.id}
                        onClick={() => decide(report, "RESOLVED")}
                      >
                        Mark resolved
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <Empty>
              {pending
                ? "No reports are waiting for review."
                : "No reports have been decided yet."}
            </Empty>
          );
        }}
      </Async>
    </Section>
  );
}

export function ModeratorOverview() {
  const state = useLoad(() =>
    Promise.all([moderationApi.reports(), moderationApi.comments()]),
  );
  return (
    <Async state={state}>
      {([reports, comments]) => {
        const open = reports.filter((report) => report.status === "PENDING");
        return (
          <>
            <StatCards
              items={[
                ["Open reports", open.length],
                [
                  "Resolved reports",
                  reports.filter((report) => report.status === "RESOLVED")
                    .length,
                ],
                [
                  "Dismissed reports",
                  reports.filter((report) => report.status === "DISMISSED")
                    .length,
                ],
                ["Recent comments", comments.length],
              ]}
            />
            <Section
              title="Needs attention"
              subtitle="The latest reports waiting for a decision."
            >
              {open.length ? (
                <div className="space-y-3">
                  {open.slice(0, 5).map((report) => (
                    <div key={report.id} className={row}>
                      <div className="min-w-0">
                        <p className="truncate font-semibold">
                          {report.targetSummary}
                        </p>
                        <p className="text-xs text-slate-500">
                          {report.targetType === "COMMENT"
                            ? "Comment"
                            : "Board"}{" "}
                          · {reasonLabel(report.reason)} ·{" "}
                          {formatDate(report.createdAt)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <Empty>Nothing is waiting for review.</Empty>
              )}
            </Section>
          </>
        );
      }}
    </Async>
  );
}

/** Every community, with its member list. Moderators and administrators can remove members there. */
export function CommunitiesView() {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const state = useLoad(() => communitiesApi.list());

  return (
    <Section
      title="Communities"
      subtitle="Review community membership and remove members who break the guidelines."
      action={
        <input
          className={`${field} w-56`}
          placeholder="Search communities..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search communities"
        />
      }
    >
      <Async state={state}>
        {(communities) => {
          const needle = search.trim().toLowerCase();
          const visible = communities.filter(
            (community) =>
              !needle ||
              `${community.name} ${community.ownerName || ""} ${community.category}`
                .toLowerCase()
                .includes(needle),
          );
          return visible.length ? (
            <div className="space-y-3">
              {visible.map((community) => (
                <div key={community.id} className={row}>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{community.name}</p>
                    <p className="text-xs text-slate-500">
                      {humanize(community.category)} · hosted by{" "}
                      {community.ownerName || "a member"} ·{" "}
                      {community.memberCount}{" "}
                      {community.memberCount === 1 ? "member" : "members"}
                    </p>
                  </div>
                  <button
                    type="button"
                    className={secondaryButton}
                    onClick={() => setSelected(community)}
                  >
                    Manage members
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <Empty>No communities found.</Empty>
          );
        }}
      </Async>
      <CommunityMembersModal
        community={selected}
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        onMemberRemoved={() => state.reload()}
      />
    </Section>
  );
}

export function GuidelinesView() {
  return (
    <Section title="Moderation guidelines">
      <ul className="list-disc space-y-2 pl-5 text-sm text-slate-600">
        <li>
          You can see and remove comments and boards on <strong>public</strong>{" "}
          boards only. Private boards stay private to their owners.
        </li>
        <li>
          Removing a comment also removes its replies. The author is notified,
          and any open reports about it are closed.
        </li>
        <li>
          Removing a board deletes its votes and comments. The owner is
          notified.
        </li>
        <li>
          Dismiss a report when the content does not break the rules. Mark it
          resolved when you handled it another way.
        </li>
        <li>
          Removals and report decisions are recorded in the audit log that
          administrators can review.
        </li>
      </ul>
    </Section>
  );
}
