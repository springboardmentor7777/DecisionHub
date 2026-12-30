const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || ""
).replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(message, status, fieldErrors = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function request(path, { body, method, token } = {}) {
  const headers = { Accept: "application/json" };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: method ?? (body === undefined ? "GET" : "POST"),
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    throw new Error(
      `Could not connect to the backend via ${API_BASE_URL || "the local Vite proxy (http://localhost:8080)"}. Start the Spring Boot API and try again.`,
      { cause: error },
    );
  }

  const responseText = await response.text();
  let data = null;
  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      const message = response.ok
        ? "The backend returned an invalid response. Check the Spring Boot terminal."
        : `The backend returned a non-JSON error (${response.status}). Check the Spring Boot terminal.`;
      throw new ApiError(message, response.status);
    }
  }

  if (!response.ok) {
    const fieldErrors = data?.fieldErrors ?? {};
    const fieldMessage = Object.entries(fieldErrors)
      .map(([field, message]) => `${field}: ${message}`)
      .join(". ");
    throw new ApiError(
      fieldMessage || data?.message || `Request failed (${response.status}).`,
      response.status,
      fieldErrors,
    );
  }

  return data;
}

export function login(credentials) {
  return request("/api/auth/login", { body: credentials });
}

export function register(details) {
  return request("/api/auth/register", { body: details });
}

export function getCurrentUser(token) {
  return request("/api/auth/me", { token });
}

export function updateProfile(token, profile) {
  return request("/api/users/me", {
    method: "PUT",
    body: profile,
    token,
  });
}

export function requestPasswordReset(email) {
  return request("/api/auth/forgot-password", { body: { email } });
}

export function resetPassword(token, newPassword) {
  return request("/api/auth/reset-password", {
    body: { token, newPassword },
  });
}

export function getAdminUsers(token) {
  return request("/api/admin/users", { token });
}

export function changeUserRole(token, userId, role) {
  return request(`/api/admin/users/${userId}/role`, {
    method: "PUT",
    body: { role },
    token,
  });
}
export function changeUserAccountStatus(token, userId, enabled) {
  return request(
    `/api/admin/users/${userId}/status?enabled=${enabled}`,
    {
      method: "PUT",
      token,
    },
  );
}
export function getAdminDashboardSummary(token) {
  return request("/api/admin/dashboard/summary", { token });
}
export function getModeratorStatus(token) {
  return request("/api/moderator/ping", { token });
}
