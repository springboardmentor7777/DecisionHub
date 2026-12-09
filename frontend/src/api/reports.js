import apiClient from './client';
import { unwrap } from './request';

export const REPORT_REASONS = ['SPAM', 'HARASSMENT', 'INAPPROPRIATE', 'MISINFORMATION', 'OTHER'];

export const reasonLabel = (reason) => ({
  SPAM: 'Spam',
  HARASSMENT: 'Harassment',
  INAPPROPRIATE: 'Inappropriate',
  MISINFORMATION: 'Misinformation',
  OTHER: 'Other',
}[reason] || reason);

export const reportsApi = {
  /** POST /api/reports -> report a comment or a public board */
  create: ({ targetType, targetId, reason, details }) => unwrap(() => apiClient.post('/api/reports', {
    targetType,
    targetId,
    reason,
    ...(details ? { details } : {}),
  })),
};

export default reportsApi;
