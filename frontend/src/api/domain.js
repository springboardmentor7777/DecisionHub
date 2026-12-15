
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

// ── Communities ──────────────────────────────────────────────────────────────

export const communityApi = {
  // Create a community
  create: (communityName, description, category, requiresApproval = false) =>
    api.post("/api/communities", {
      communityName,
      description,
      category,
      requiresApproval,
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
  update: (id, communityName, description, category, requiresApproval) =>
    api.put(`/api/communities/${id}`, {
      communityName,
      description,
      category,
      requiresApproval,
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

  // Get community members (optional ?status=PENDING|APPROVED)
  getMembers: (id, status) =>
    api.get(`/api/communities/${id}/members`, {
      params: status ? { status } : {},
    }),

  // Get the signed-in user's membership / approval state
  getMyMembershipStatus: (id) =>
    api.get(`/api/communities/${id}/members/me/status`),

  // Get approved community moderators
  getModerators: (id) =>
    api.get(`/api/communities/${id}/moderators`),

  // Moderator / Creator: Approve a pending join request
  approveMember: (communityId, userId) =>
    api.patch(`/api/communities/${communityId}/members/${userId}/approve`),

  // Moderator / Creator: Reject a pending join request
  rejectMember: (communityId, userId) =>
    api.patch(`/api/communities/${communityId}/members/${userId}/reject`),

  // Moderator / Creator: Remove a member from the community
  removeMember: (communityId, userId) =>
    api.delete(`/api/communities/${communityId}/members/${userId}`),

  // Creator / Admin: Promote to MODERATOR or demote to MEMBER
  updateMemberRole: (communityId, userId, role) =>
    api.patch(`/api/communities/${communityId}/members/${userId}/role`, { role }),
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

  // Get all discussions (optional ?category=Tech&communityId=1&type=ADVICE)
  getAll: (params = {}) =>
    api.get("/api/discussions", {
      params: typeof params === "string"
        ? (params && params !== "All" ? { category: params } : {})
        : params,
    }),

  // Get discussion by ID
  getById: (id) =>
    api.get(`/api/discussions/${id}`),

  // Update a discussion
  update: (id, payload) =>
    api.put(`/api/discussions/${id}`, payload),

  // Delete a discussion
  delete: (id) =>
    api.delete(`/api/discussions/${id}`),

  // Moderator / Admin: get discussions in moderated scope
  getModerated: (communityId) =>
    api.get("/api/moderator/discussions", {
      params: communityId ? { communityId } : {},
    }),

  // Lock or unlock a discussion
  lock: (id) =>
    api.patch(`/api/discussions/${id}/lock`),

  unlock: (id) =>
    api.patch(`/api/discussions/${id}/unlock`),

  // Highlight / pin a discussion
  highlight: (id, highlighted = true) =>
    api.patch(`/api/discussions/${id}/highlight`, { highlighted }),

  // Toggle expert advice badge on a discussion
  setExpertAdvice: (id, expertAdvice = true) =>
    api.patch(`/api/discussions/${id}/expert-advice`, { expertAdvice }),

  // Get threaded comments for a discussion
  getComments: (discussionId, threaded = true) =>
    api.get(`/api/discussions/${discussionId}/comments`, {
      params: { threaded },
    }),

  // Add a root comment or nested reply
  addComment: (discussionId, payload) =>
    api.post(`/api/discussions/${discussionId}/comments`, payload),

  // Edit a discussion comment
  updateComment: (discussionId, commentId, payload) =>
    api.put(`/api/discussions/${discussionId}/comments/${commentId}`, payload),

  // Delete a discussion comment
  deleteComment: (discussionId, commentId) =>
    api.delete(`/api/discussions/${discussionId}/comments/${commentId}`),

  // Highlight a discussion comment
  highlightComment: (discussionId, commentId, highlighted = true) =>
    api.patch(`/api/discussions/${discussionId}/comments/${commentId}/highlight`, { highlighted }),

  // Toggle expert advice badge on a discussion comment
  setCommentExpertAdvice: (discussionId, commentId, expertAdvice = true) =>
    api.patch(`/api/discussions/${discussionId}/comments/${commentId}/expert-advice`, { expertAdvice }),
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

  // Mark all notifications as read
  markAllAsRead: () =>
    api.patch("/api/notifications/read-all"),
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

  // Current user: Get reported target IDs for a target type
  getMyTargets: (targetType = "DISCUSSION") =>
    api.get("/api/reports/my", { params: { targetType } }),

  // Current user: Get submitted reports with status and resolution details
  getMyDetails: () =>
    api.get("/api/reports/my/details"),

  // Admin: Get all reports
  getAll: () =>
    api.get("/api/admin/reports"),

  // Admin: Update report status (with optional resolution note / target hiding)
  updateStatus: (reportId, status, options = {}) => {
    const { resolutionNote, hideTarget } = options || {};
    return api.patch(`/api/admin/reports/${reportId}`, {
      status,
      ...(resolutionNote !== undefined && resolutionNote !== null && String(resolutionNote).trim() !== ""
        ? { resolutionNote: String(resolutionNote).trim() }
        : {}),
      ...(hideTarget !== undefined ? { hideTarget: Boolean(hideTarget) } : {}),
    });
  },

  // Community moderator: retrieve reports in moderated communities.
  getModeratorReports: (communityId) =>
    api.get("/api/moderator/reports", {
      params: communityId ? { communityId } : {},
    }),

  // Community moderator: review a report within their moderation scope.
  reviewAsModerator: (reportId, status, options = {}) => {
    const { resolutionNote, hideTarget = false } = options || {};
    return api.patch(`/api/moderator/reports/${reportId}`, {
      status,
      ...(resolutionNote !== undefined && resolutionNote !== null && String(resolutionNote).trim() !== ""
        ? { resolutionNote: String(resolutionNote).trim() }
        : {}),
      hideTarget: Boolean(hideTarget),
    });
  },

  // Moderator / Admin: hide reported target content
  hideContent: (targetType, targetId) =>
    api.patch(`/api/moderator/content/${encodeURIComponent(targetType)}/${targetId}/hide`),

  // Moderator / Admin: restore hidden target content
  restoreContent: (targetType, targetId) =>
    api.patch(`/api/moderator/content/${encodeURIComponent(targetType)}/${targetId}/restore`),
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
  // Search eligible users for @mentions in comments
  searchForMentions: (query = "", discussionId = null) => {
    const trimmedQuery = String(query ?? "").trim();
    const numericDiscussionId =
      discussionId != null && discussionId !== "" && Number.isFinite(Number(discussionId)) && Number(discussionId) > 0
        ? Number(discussionId)
        : null;

    return api.get("/api/users/search", {
      params: {
        ...(trimmedQuery ? { q: trimmedQuery } : {}),
        ...(numericDiscussionId != null ? { discussionId: numericDiscussionId } : {}),
      },
    });
  },

  // Get user by ID
  getById: (id) =>
    api.get(`/api/users/${id}`),

  // Update user details
  update: (id, fullName) =>
    api.put(`/api/users/${id}`, { fullName }),
};
