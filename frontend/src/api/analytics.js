import apiClient from './client';
import { unwrap } from './request';

export const analyticsApi = {
  /** GET /api/analytics/dashboard -> { activeDecisions, votesCast, communityMemberships, popularCategories } */
  dashboard: () => unwrap(() => apiClient.get('/api/analytics/dashboard')),
};

export default analyticsApi;
