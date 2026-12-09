import apiClient from './client';
import { unwrap } from './request';

export { NOTIFICATION_TYPES, classifyNotification } from '../utils/notificationTypes';

export const notificationsApi = {
  /** GET /api/notifications -> [{ id, message, link, read, createdAt }] */
  list: () => unwrap(() => apiClient.get('/api/notifications')),
  /** PATCH /api/notifications/{id}/read */
  markRead: (id) => unwrap(() => apiClient.patch(`/api/notifications/${id}/read`)),
  /** The backend has no bulk endpoint yet, so this marks each unread notification in turn. */
  markAllRead: async (ids) => {
    const results = await Promise.allSettled(ids.map((id) => notificationsApi.markRead(id)));
    const failed = results.filter((result) => result.status === 'rejected').length;
    if (failed) throw new Error(`${failed} notification${failed === 1 ? '' : 's'} could not be marked as read.`);
  },
};

export default notificationsApi;
