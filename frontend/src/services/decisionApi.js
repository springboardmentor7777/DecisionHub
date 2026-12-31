const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || ""
).replace(/\/+$/, "");

async function request(path, token, { method = "GET", body } = {}) {
  const headers = { Accept: "application/json" };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    throw new Error(
      `Could not connect to the backend via ${API_BASE_URL || "the local Vite proxy (http://localhost:8080)"}. Check that the backend is running.`,
      { cause: error },
    );
  }

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const fieldErrors = data?.fieldErrors ?? {};
    const details = Object.entries(fieldErrors)
      .map(([field, message]) => `${field}: ${message}`)
      .join(". ");
    throw new Error(details || data?.message || `Request failed (${response.status}).`);
  }

  return data;
}

export function listDecisionBoards(token) {
  return request("/api/decisions", token);
}

export function createDecisionBoard(token, board) {
  return request("/api/decisions", token, { method: "POST", body: board });
}

export function deleteDecisionBoard(token, boardId) {
  return request(`/api/decisions/${boardId}`, token, { method: "DELETE" });
}

export function replaceDecisionFactors(token, boardId, factors) {
  return request(`/api/decisions/${boardId}/factors`, token, {
    method: "PUT",
    body: factors,
  });
}

export function saveOptionScores(token, boardId, optionId, scores) {
  return request(`/api/decisions/${boardId}/options/${optionId}/scores`, token, {
    method: "PUT",
    body: { scores },
  });
}

export function getDecisionComparison(token, boardId) {
  return request(`/api/decisions/${boardId}/comparison`, token);
}

export function listDecisionPolls(token, boardId) {
  return request(`/api/decisions/${boardId}/polls`, token);
}

export function createDecisionPoll(token, boardId, poll) {
  return request(`/api/decisions/${boardId}/polls`, token, {
    method: "POST",
    body: poll,
  });
}

export function castPollVote(token, pollId, vote) {
  return request(`/api/polls/${pollId}/votes`, token, {
    method: "POST",
    body: vote,
  });
}

export function getPollResults(token, pollId) {
  return request(`/api/polls/${pollId}/results`, token);
}

export function closeDecisionPoll(token, pollId) {
  return request(`/api/polls/${pollId}/close`, token, { method: "PATCH" });
}

export function listCommunities(token) {
  return request("/api/communities", token);
}

export function getCommunity(token, communityId) {
  return request(`/api/communities/${communityId}`, token);
}

export function createCommunity(token, community) {
  return request("/api/communities", token, {
    method: "POST",
    body: community,
  });
}

export function joinCommunity(token, communityId) {
  return request(`/api/communities/${communityId}/join`, token, {
    method: "POST",
    body: {},
  });
}

export function leaveCommunity(token, communityId) {
  return request(`/api/communities/${communityId}/members/me`, token, {
    method: "DELETE",
  });
}

export function listCommunityMembers(token, communityId) {
  return request(`/api/communities/${communityId}/members`, token);
}

export function listDiscussionComments(token, decisionId) {
  return request(`/api/decisions/${decisionId}/comments`, token);
}

export function createDiscussionComment(token, decisionId, comment) {
  return request(`/api/decisions/${decisionId}/comments`, token, {
    method: "POST",
    body: comment,
  });
}

export function deleteDiscussionComment(token, decisionId, commentId) {
  return request(`/api/decisions/${decisionId}/comments/${commentId}`, token, {
    method: "DELETE",
  });
}

export function reportDiscussionComment(token, commentId, report) {
  return request(`/api/reports/comments/${commentId}`, token, {
    method: "POST",
    body: report,
  });
}

export function listModerationReports(token, status) {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return request(`/api/moderator/reports${query}`, token);
}

export function listModeratorPolls(token) {
  return request("/api/moderator/polls", token);
}

export function reviewModerationReport(token, reportId, action) {
  return request(`/api/moderator/reports/${reportId}/review`, token, {
    method: "PATCH",
    body: { action },
  });
}

export function getAnalyticsSummary(token) {
  return request("/api/analytics/summary", token);
}

export function listNotifications(token) {
  return request("/api/notifications", token);
}

export function markNotificationRead(token, notificationId) {
  return request(`/api/notifications/${notificationId}/read`, token, {
    method: "PATCH",
  });
}

export function markAllNotificationsRead(token) {
  return request("/api/notifications/read-all", token, { method: "PATCH" });
}


export function registerDeviceToken(authToken, fcmToken) {
  return request("/api/device-tokens", authToken, {
    method: "POST",
    body: { token: fcmToken },
  });
}

export function removeDeviceToken(authToken, fcmToken) {
  return request("/api/device-tokens", authToken, {
    method: "DELETE",
    body: { token: fcmToken },
  });
}


export function getDecisionReport(token, decisionId) {
  return request(`/api/decisions/${decisionId}/report`, token);
}

export function listAdminAuditLogs(token) {
  return request("/api/admin/audit-logs", token);
}
