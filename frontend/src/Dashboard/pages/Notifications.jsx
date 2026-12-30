
import { useEffect, useState } from "react";
import { Bell, CheckCheck, Smartphone } from "lucide-react";
import { useAuth } from "../../auth/useAuth.js";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../services/decisionApi.js";
import {
  enablePushNotifications,
  disablePushNotifications,
  listenForForegroundMessages,
} from "../../services/pushNotificationService.js";

function Notifications() {
  const { token } = useAuth();

  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState("");

  useEffect(() => {
    let active = true;

    listNotifications(token)
      .then((response) => {
        if (active) {
          setItems(response.notifications);
          setUnreadCount(response.unreadCount);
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

  // Listen for Firebase messages while the page is open.
  useEffect(() => {
    let active = true;
    let unsubscribe;

    listenForForegroundMessages((payload) => {
      if (!active) return;

      const title =
        payload.data?.title ||
        payload.notification?.title ||
        "DecisionHub";

      const body =
        payload.data?.body ||
        payload.notification?.body ||
        "You have a new notification.";

      setPushMessage(`${title}: ${body}`);
    })
      .then((stopListening) => {
        if (active) {
          unsubscribe = stopListening;
        } else {
          stopListening();
        }
      })
      .catch((requestError) => {
        if (active) {
          console.error("Could not listen for push messages:", requestError);
        }
      });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  async function handleEnablePush() {
    setPushBusy(true);
    setError("");
    setPushMessage("");

    try {
      await enablePushNotifications(token);
      setPushEnabled(true);
      setPushMessage("Push notifications are enabled on this browser.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setPushBusy(false);
    }
  }

  async function handleDisablePush() {
    setPushBusy(true);
    setError("");
    setPushMessage("");

    try {
      await disablePushNotifications(token);
      setPushEnabled(false);
      setPushMessage(
        "Push notifications have been disabled for this account on this browser."
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setPushBusy(false);
    }
  }

  async function handleRead(item) {
    setBusy(true);
    setError("");

    try {
      const updated = await markNotificationRead(token, item.id);

      setItems((current) =>
        current.map((notification) =>
          notification.id === item.id ? updated : notification
        )
      );

      setUnreadCount((count) =>
        Math.max(0, count - (item.read ? 0 : 1))
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleReadAll() {
    setBusy(true);
    setError("");

    try {
      const response = await markAllNotificationsRead(token);
      setItems(response.notifications);
      setUnreadCount(response.unreadCount);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="min-h-full space-y-7 pb-8">
      <div className="dh-section-banner flex flex-wrap items-center justify-between gap-4 rounded-3xl p-7 text-white shadow-xl sm:p-9">
        <div>
          <p className="text-sm font-medium">
            WORKSPACE / NOTIFICATIONS
          </p>

          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">
            Notifications
          </h1>

          <p className="mt-2 text-sm">
            {unreadCount} unread notification
            {unreadCount === 1 ? "" : "s"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleReadAll}
          disabled={busy || unreadCount === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-semibold disabled:opacity-50 hover:bg-violet-50"
        >
          <CheckCheck size={18} />
          Mark all read
        </button>
      </div>

      {/* Browser push notification settings */}
      <div className="rounded-2xl border border-violet-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Smartphone className="mt-1 text-violet-600" size={24} />

            <div>
              <h2 className="font-semibold text-slate-900">
                Browser Push Notifications
              </h2>

              <p className="mt-1 text-sm text-slate-600">
                Receive DecisionHub notifications even when this page
                is running in the background.
              </p>
            </div>
          </div>

          {pushEnabled ? (
            <button
              type="button"
              onClick={handleDisablePush}
              disabled={pushBusy}
              className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50"
            >
              {pushBusy ? "Please wait..." : "Disable notifications"}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleEnablePush}
              disabled={pushBusy}
              className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
            >
              {pushBusy ? "Please wait..." : "Enable notifications"}
            </button>
          )}
        </div>

        {pushMessage && (
          <p
            role="status"
            className="mt-4 rounded-xl bg-violet-50 p-3 text-sm text-violet-800"
          >
            {pushMessage}
          </p>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {loading ? (
        <p className="rounded-2xl bg-white p-8 text-center text-slate-500">
          Loading notifications...
        </p>
      ) : items.length ? (
        <div className="space-y-3">
          {items.map((item) => (
            <article
              key={item.id}
              className={`flex items-start gap-4 rounded-2xl border p-5 ${
                item.read
                  ? "border-slate-200 bg-white"
                  : "border-orange-200 bg-orange-50"
              }`}
            >
              <Bell
                size={20}
                className={
                  item.read
                    ? "mt-1 text-slate-400"
                    : "mt-1 text-orange-600"
                }
              />

              <div className="min-w-0 flex-1">
                <h2 className="font-semibold text-slate-900">
                  {item.title}
                </h2>

                <p className="mt-1 text-sm leading-6 text-slate-600">
                  {item.message}
                </p>

                <time className="mt-2 block text-xs text-slate-500">
                  {new Date(item.createdAt).toLocaleString()}
                </time>
              </div>

              {!item.read && (
                <button
                  type="button"
                  onClick={() => handleRead(item)}
                  disabled={busy}
                  className="shrink-0 rounded-lg border border-orange-200 px-3 py-2 text-sm font-semibold text-orange-800 disabled:opacity-50"
                >
                  Mark read
                </button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">
          <Bell size={40} className="mx-auto text-orange-600" />

          <h2 className="mt-4 text-xl font-bold text-slate-900">
            You're all caught up
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Notifications about poll votes, comments, and community joins
            will appear here.
          </p>
        </div>
      )}
    </section>
  );
}

export default Notifications;
