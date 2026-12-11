import apiClient from "./client";
import { unwrap } from "./request";

export const COMMUNITY_CATEGORIES = [
  "CAREER",
  "EDUCATION",
  "TECHNOLOGY",
  "TRAVEL",
  "FINANCE",
  "LIFESTYLE",
  "OTHER",
];

export const communitiesApi = {
  list: () => unwrap(() => apiClient.get("/api/communities")),
  get: (id) => unwrap(() => apiClient.get(`/api/communities/${id}`)),
  boards: (id) => unwrap(() => apiClient.get(`/api/communities/${id}/boards`)),
  update: (id, community) =>
    unwrap(() => apiClient.put(`/api/communities/${id}`, community)),
  remove: (id) => unwrap(() => apiClient.delete(`/api/communities/${id}`)),
  create: (community) =>
    unwrap(() => apiClient.post("/api/communities", community)),
  join: (id) => unwrap(() => apiClient.post(`/api/communities/${id}/members`)),
  leave: (id) =>
    unwrap(() => apiClient.delete(`/api/communities/${id}/members/me`)),
  members: (id) =>
    unwrap(() => apiClient.get(`/api/communities/${id}/members`)),
  /** DELETE /api/communities/{id}/members/{userId} -> owner, moderator or administrator only */
  removeMember: (id, userId) =>
    unwrap(() => apiClient.delete(`/api/communities/${id}/members/${userId}`)),
};

export default communitiesApi;
