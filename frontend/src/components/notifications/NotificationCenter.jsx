import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  MessageSquare,
  ShieldAlert,
  Users,
  Vote,
  X,
} from "lucide-react";
import useNotifications from "../../hooks/useNotifications";
import {
  NOTIFICATION_TYPES,
  classifyNotification,
} from "../../api/notifications";
import { timeAgo } from "../../utils/chartData";
import Spinner from "../common/Spinner";

const TYPE_ICONS = {
  VOTE: Vote,
  COMMENT: MessageSquare,
  COMMUNITY: Users,
  SYSTEM: ShieldAlert,
};
const TYPE_TONES = {
  VOTE: "bg-marigold-100 text-marigold-600",
  COMMENT: "bg-brand-100 text-brand-700",
  COMMUNITY: "bg-brand-100 text-brand-700",
  SYSTEM: "bg-slate-200 text-slate-700",
};

const FILTERS = [
  { id: "ALL", label: "All" },
  { id: "UNREAD", label: "Unread" },
  ...Object.entries(NOTIFICATION_TYPES).map(([id, type]) => ({
    id,
    label: type.label,
  })),
];

const isInternalLink = (link) =>
  typeof link === "string" && link.startsWith("/") && !link.startsWith("//");

/**
 * Notification bell with an unread badge. Opens a side drawer listing voting reminders, comment
 * alerts, poll updates, community notices and system messages, with mark-as-read controls.
 */
export const NotificationCenter = ({ className = "" }) => {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("ALL");
  const { items, loading, error, unreadCount, refresh, markRead, markAllRead } =
    useNotifications();
  const navigate = useNavigate();
  const buttonRef = useRef(null);
  const drawerRef = useRef(null);

  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return undefined;
    refresh();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawerRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      buttonRef.current?.focus();
    };
  }, [open, refresh]);

  const typed = useMemo(
    () => items.map((item) => ({ ...item, type: classifyNotification(item) })),
    [items],
  );
  const visible = typed.filter((item) => {
    if (filter === "ALL") return true;
    if (filter === "UNREAD") return !item.read;
    return item.type === filter;
  });

  const openNotification = (item) => {
    if (!item.read) markRead(item.id);
    if (isInternalLink(item.link)) {
      close();
      navigate(item.link);
    }
  };

  const badge = unreadCount > 99 ? "99+" : String(unreadCount);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={
          unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"
        }
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`relative grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-ink ${className}`}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span
            className="absolute -right-1 -top-1 grid min-w-[1.25rem] place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-5 text-white"
            aria-hidden="true"
          >
            {badge}
          </span>
        )}
      </button>

      {open &&
        createPortal(
          <div className="fixed inset-0 z-50" role="presentation">
            <div
              className="absolute inset-0 bg-ink/40"
              onClick={close}
              aria-hidden="true"
            />
            <aside
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="Notifications"
              tabIndex={-1}
              className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl outline-none"
            >
              <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">
                    Notifications
                  </h2>
                  <p className="text-xs text-ink/55" aria-live="polite">
                    {unreadCount
                      ? `${unreadCount} unread`
                      : "You are all caught up"}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={markAllRead}
                    disabled={!unreadCount}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-brand-800 hover:bg-brand-50 disabled:cursor-not-allowed disabled:text-ink/30 disabled:hover:bg-transparent"
                  >
                    <CheckCheck size={14} /> Mark all read
                  </button>
                  <button
                    type="button"
                    onClick={close}
                    aria-label="Close notifications"
                    className="grid h-8 w-8 place-items-center rounded-full text-ink/60 hover:bg-slate-100 hover:text-ink"
                  >
                    <X size={18} />
                  </button>
                </div>
              </header>

              <div
                className="flex gap-2 overflow-x-auto border-b border-slate-200 px-5 py-3"
                role="tablist"
                aria-label="Filter notifications"
              >
                {FILTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={filter === item.id}
                    onClick={() => setFilter(item.id)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${filter === item.id ? "bg-brand-800 text-white" : "bg-slate-100 text-ink/65 hover:bg-slate-200"}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto">
                {error && (
                  <p
                    role="alert"
                    className="m-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
                  >
                    {error}
                  </p>
                )}
                {loading && !items.length ? (
                  <div className="flex justify-center py-12">
                    <Spinner size="lg" className="text-brand-700" />
                  </div>
                ) : visible.length ? (
                  <ul className="divide-y divide-slate-100">
                    {visible.map((item) => {
                      const Icon = TYPE_ICONS[item.type];
                      const clickable = isInternalLink(item.link) || !item.read;
                      return (
                        <li
                          key={item.id}
                          className={item.read ? "" : "bg-brand-50/60"}
                        >
                          <button
                            type="button"
                            onClick={() => openNotification(item)}
                            disabled={!clickable}
                            className="flex w-full items-start gap-3 px-5 py-4 text-left transition hover:bg-slate-50 disabled:cursor-default disabled:hover:bg-transparent"
                          >
                            <span
                              className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full ${TYPE_TONES[item.type]}`}
                            >
                              <Icon size={16} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span
                                className={`block text-sm leading-snug ${item.read ? "text-ink/70" : "font-semibold text-ink"}`}
                              >
                                {item.message}
                              </span>
                              <span className="mt-1 flex items-center gap-2 text-xs text-ink/50">
                                <span>
                                  {NOTIFICATION_TYPES[item.type].label}
                                </span>
                                <span aria-hidden="true">•</span>
                                <time dateTime={item.createdAt}>
                                  {timeAgo(item.createdAt)}
                                </time>
                              </span>
                            </span>
                            {!item.read && (
                              <span
                                className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-600"
                                aria-label="Unread"
                              />
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="px-6 py-16 text-center">
                    <Bell className="mx-auto text-ink/25" size={32} />
                    <p className="mt-3 text-sm font-semibold text-ink/70">
                      {filter === "ALL"
                        ? "No notifications yet"
                        : "Nothing here"}
                    </p>
                    <p className="mt-1 text-sm text-ink/50">
                      {filter === "ALL"
                        ? "Comments on your decisions, community updates and moderation notices will show up here."
                        : "Try a different filter to see other notifications."}
                    </p>
                  </div>
                )}
              </div>
            </aside>
          </div>,
          document.body,
        )}
    </>
  );
};

export default NotificationCenter;
