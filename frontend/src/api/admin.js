import apiClient from "./client";
import { unwrap } from "./request";

export const ROLES = ["USER", "MODERATOR", "ADMIN"];

export const roleLabel = (role) =>
  ({
    USER: "User",
    MODERATOR: "Moderator",
    ADMIN: "Administrator",
  })[role] || role;

/** Administrator-only endpoints (/api/admin/**). */
export const adminApi = {
  /** GET /api/admin/users -> [{ id, email, displayName, role, enabled, createdAt }] */
  listUsers: ({ role, q } = {}) =>
    unwrap(() =>
      apiClient.get("/api/admin/users", {
        params: { ...(role ? { role } : {}), ...(q ? { q } : {}) },
      }),
    ),
  /** PATCH /api/admin/users/{id}/role */
  updateRole: (id, role) =>
    unwrap(() => apiClient.patch(`/api/admin/users/${id}/role`, { role })),
  /** PATCH /api/admin/users/{id}/status -> enable or disable an account */
  setEnabled: (id, enabled) =>
    unwrap(() => apiClient.patch(`/api/admin/users/${id}/status`, { enabled })),
  /** GET /api/admin/audit-logs -> the 100 most recent audited actions */
  purgeLogs: () => unwrap(() => apiClient.delete("/api/admin/audit-logs")),
  auditLogs: () => unwrap(() => apiClient.get("/api/admin/audit-logs")),
};

export default adminApi;
