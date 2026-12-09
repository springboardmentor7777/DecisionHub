import { useCallback, useEffect, useRef, useState } from 'react';
import notificationsApi from '../api/notifications';

const POLL_MS = 30000;

/**
 * Loads the signed-in user's notifications and keeps them fresh: it refreshes every 30 seconds
 * while the tab is visible, and again when the tab regains focus. Read changes are applied
 * immediately and rolled back if the server rejects them.
 */
export const useNotifications = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const data = await notificationsApi.list();
      if (!mounted.current) return;
      setItems([...data].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
      setError('');
    } catch (loadError) {
      if (mounted.current) setError(loadError.message);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    refresh();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, POLL_MS);
    window.addEventListener('focus', refresh);
    return () => {
      mounted.current = false;
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  const markRead = useCallback(async (id) => {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, read: true } : item)));
    try {
      await notificationsApi.markRead(id);
    } catch (markError) {
      if (!mounted.current) return;
      setItems((current) => current.map((item) => (item.id === id ? { ...item, read: false } : item)));
      setError(markError.message);
    }
  }, []);

  const markAllRead = useCallback(async () => {
    const unreadIds = items.filter((item) => !item.read).map((item) => item.id);
    if (!unreadIds.length) return;
    setItems((current) => current.map((item) => ({ ...item, read: true })));
    try {
      await notificationsApi.markAllRead(unreadIds);
    } catch (markError) {
      if (mounted.current) setError(markError.message);
      await refresh();
    }
  }, [items, refresh]);

  return {
    items,
    loading,
    error,
    unreadCount: items.filter((item) => !item.read).length,
    refresh,
    markRead,
    markAllRead,
  };
};

export default useNotifications;
