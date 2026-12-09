
/**
 * DecisionHub API Service — Domain Operations
 *
 * All requests use the shared Axios instance from api/axios.js.
 * Axios automatically attaches the JWT Bearer token.
 *
 * Error handling:
 * Callers receive the raw Axios error.
 */

import api from "./axios";

// ── Communities ──────────────────────────────────────────────────────────────

export const communityApi = {
  // Create a community
  create: (communityName, description, category) =>
    api.post("/api/communities", {
      communityName,
      description,
      category,
    }),

  // Get all communities or filter by category
  getAll: (category) =>
    api.get("/api/communities", {
      params: category && category !== "All" ? { category } : {},
    }),

  // Get community details
  getById: (id) =>
    api.get(`/api/communities/${id}`),

  // Update a community
  update: (id, communityName, description, category) =>
    api.put(`/api/communities/${id}`, {
      communityName,
      description,
      category,
    }),

  // Delete a community
  delete: (id) =>
    api.delete(`/api/communities/${id}`),

  // Join the current user's community
  join: (id) =>
    api.post(`/api/communities/${id}/members/me`),

  // Leave the current user's community
  leave: (id) =>
    api.delete(`/api/communities/${id}/members/me`),

  // Get community members
  getMembers: (id) =>
    api.get(`/api/communities/${id}/members`),

  // Get approved community moderators
  getModerators: (id) =>
    api.get(`/api/communities/${id}/moderators`),
};

// ── Decisions ────────────────────────────────────────────────────────────────


export const decisionApi = {
  // Create a decision
  create: (payload) =>
    api.post("/api/decisions", payload),

  // Get all decisions
  getAll: () =>
    api.get("/api/decisions"),

  // Get decision by ID
  getById: (id) =>
    api.get(`/api/decisions/${id}`),

  // Update a decision
  update: (id, payload) =>
    api.put(`/api/decisions/${id}`, payload),

  // Delete a decision
  delete: (id) =>
    api.delete(`/api/decisions/${id}`),
};


// ── Options ──────────────────────────────────────────────────────────────────

export const optionApi = {
  // Add an option to a decision
  add: (decisionId, optionText) =>
    api.post(`/api/decisions/${decisionId}/options`, { optionText }),

  // Get decision options
  getAll: (decisionId) =>
    api.get(`/api/decisions/${decisionId}/options`),
};

// ── Votes ────────────────────────────────────────────────────────────────────

export const voteApi = {
  // Cast a vote
  cast: (decisionId, payload) =>
    api.post(`/api/decisions/${decisionId}/votes`, payload),

  // Get voting results
  getResults: (decisionId) =>
    api.get(`/api/decisions/${decisionId}/votes/results`),
};

// ── Comparisons ───────────────────────────────────────────────────────────────

export const comparisonApi = {
  // Create a comparison session
  create: (payload) =>
    api.post("/api/comparisons", payload),

  // Get all comparisons
  getAll: () =>
    api.get("/api/comparisons"),

  // Get comparison by ID
  getById: (id) =>
    api.get(`/api/comparisons/${id}`),

  // Update comparison score
  updateScore: (id, itemId, criterionId, score) =>
    api.put(`/api/comparisons/${id}/scores`, {
      itemId,
      criterionId,
      score,
    }),

  // Delete comparison
  delete: (id) =>
    api.delete(`/api/comparisons/${id}`),
};

// ── Discussions ─────────────────────────────────────────────────────────────

export const discussionApi = {
  // Create a discussion
  create: (payload) =>
    api.post("/api/discussions", payload),

  // Get all discussions (optional ?category=Tech)
  getAll: (category) =>
    api.get("/api/discussions", {
      params: category && category !== "All" ? { category } : {},
    }),

  // Get discussion by ID
  getById: (id) =>
    api.get(`/api/discussions/${id}`),
};

// ── Comments ─────────────────────────────────────────────────────────────────

export const commentApi = {
  // Add a comment
  add: (decisionId, commentText, parentId = null) =>
    api.post(`/api/decisions/${decisionId}/comments`, {
      commentText,
      parentId,
    }),

  // Get comments
  getAll: (decisionId) =>
    api.get(`/api/decisions/${decisionId}/comments`),
};

// ── Notifications ─────────────────────────────────────────────────────────────

export const notificationApi = {
  // Get current user's notifications
  getMyNotifications: () =>
    api.get("/api/notifications"),

  // Mark notification as read
  markAsRead: (notificationId) =>
    api.patch(`/api/notifications/${notificationId}/read`),
};

// ── Reports ───────────────────────────────────────────────────────────────────

export const reportApi = {
  // Create a report
  create: (targetType, targetId, reason) =>
    api.post("/api/reports", {
      targetType,
      targetId,
      reason,
    }),

  // Admin: Get all reports
  getAll: () =>
    api.get("/api/admin/reports"),

  // Admin: Update report status
  updateStatus: (reportId, status) =>
    api.patch(`/api/admin/reports/${reportId}`, { status }),
};

// ── Analytics ─────────────────────────────────────────────────────────────────

export const analyticsApi = {
  // Admin: Platform-wide analytics
  getPlatformAnalytics: (params = {}) =>
    api.get("/api/admin/analytics", { params }),

  // Admin: Paginated community metrics
  getPlatformCommunities: (params = {}) =>
    api.get("/api/admin/analytics/communities", { params }),

  // Community Moderator / Admin: Community-scoped analytics
  getCommunityAnalytics: (communityId, params = {}) =>
    api.get(`/api/communities/${communityId}/analytics`, { params }),

  // Authenticated: Discussion analytics (respects community access & hidden content)
  getDiscussionAnalytics: (params = {}) =>
    api.get("/api/discussions/analytics", { params }),
};

// ── Users ─────────────────────────────────────────────────────────────────────

export const userApi = {
  // Get user by ID
  getById: (id) =>
    api.get(`/api/users/${id}`),

  // Update user details
  update: (id, fullName) =>
    api.put(`/api/users/${id}`, { fullName }),
};
