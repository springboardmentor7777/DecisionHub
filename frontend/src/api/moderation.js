import apiClient from './client';
import { unwrap } from './request';

/** Moderator and administrator endpoints (/api/moderation/**). Only public-board content is visible. */
export const moderationApi = {
  /** GET /api/moderation/comments -> the 50 most recent comments on public boards */
  comments: () => unwrap(() => apiClient.get('/api/moderation/comments')),
  deleteComment: (id) => unwrap(() => apiClient.delete(`/api/moderation/comments/${id}`)),
  deleteBoard: (id) => unwrap(() => apiClient.delete(`/api/moderation/boards/${id}`)),
  /** GET /api/moderation/reports[?status=PENDING|RESOLVED|DISMISSED] -> newest first, at most 100 */
  reports: (status) => unwrap(() => apiClient.get('/api/moderation/reports', {
    params: status ? { status } : {},
  })),
  /** PATCH /api/moderation/reports/{id} with status RESOLVED or DISMISSED and an optional note */
  reviewReport: (id, { status, note }) => unwrap(() => apiClient.patch(`/api/moderation/reports/${id}`, {
    status,
    ...(note ? { note } : {}),
  })),
};

export default moderationApi;
