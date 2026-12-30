import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../auth/useAuth.js";
import {
  changeUserRole,
  changeUserAccountStatus,
  getAdminDashboardSummary,
  getAdminUsers,
} from "../services/authApi.js";
import RoleDashboardShell from "./RoleDashboardShell.jsx";
import ModerationReports from "./pages/ModerationReports.jsx";
import SystemLogs from "./pages/SystemLogs.jsx";
import MyProfile from "./pages/MyProfile.jsx";
const navigation = [
  { name: "Overview", icon: "⌂" },
  { name: "User Management", icon: "♙" },
  { name: "Content Moderation", icon: "⚑" },
  { name: "System Logs", icon: "⌁" },
];

const roles = ["USER", "COMMUNITY_MODERATOR", "ADMIN"];

function AdminDashboard() {
  const { signOut, token, user } = useAuth();
  const [activePage, setActivePage] = useState("Overview");
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState(null);
  const [summaryRequest, setSummaryRequest] = useState(0);
  const [loadedSummaryRequest, setLoadedSummaryRequest] = useState("");
  const [summaryError, setSummaryError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingError, setLoadingError] = useState("");
  const [actionError, setActionError] = useState("");
  const [savingUserId, setSavingUserId] = useState(null);

  const summaryRequestKey = `${token}:${summaryRequest}`;
  const summaryLoading = loadedSummaryRequest !== summaryRequestKey;

  useEffect(() => {
    let active = true;
    getAdminDashboardSummary(token)
      .then((data) => {
        if (active) {
          setSummary(data);
          setSummaryError("");
          setLoadedSummaryRequest(summaryRequestKey);
        }
      })
      .catch((error) => {
        if (active) {
          setSummaryError(
            error instanceof Error
              ? error.message
              : "Could not load dashboard statistics.",
          );
          setLoadedSummaryRequest(summaryRequestKey);
        }
      });

    return () => {
      active = false;
    };
  }, [token, summaryRequest, summaryRequestKey]);

  function loadSummary() {
    setSummaryRequest((current) => current + 1);
  }

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setLoadingError("");
    try {
      setUsers(await getAdminUsers(token));
    } catch (error) {
      setLoadingError(
        error instanceof Error ? error.message : "Could not load users.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  function handleSelectPage(page) {
    setActivePage(page);
    if (activePage === "User Management") {
      return;
    }
    if (page === "User Management") {
      loadUsers();
    }
  }

  async function handleRoleChange(targetUser, role) {
    setActionError("");
    setSavingUserId(targetUser.id);
    try {
      const updatedUser = await changeUserRole(token, targetUser.id, role);
      setUsers((currentUsers) =>
        currentUsers.map((currentUser) =>
          currentUser.id === updatedUser.id ? updatedUser : currentUser,
        ),
      );
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not update the role.",
      );
    } finally {
      setSavingUserId(null);
    }
  }
  async function handleAccountStatusChange(targetUser, enabled) {
  setActionError("");
  setSavingUserId(targetUser.id);

  try {
    const updatedUser = await changeUserAccountStatus(
      token,
      targetUser.id,
      enabled,
    );

    setUsers((currentUsers) =>
      currentUsers.map((currentUser) =>
        currentUser.id === updatedUser.id ? updatedUser : currentUser,
      ),
    );
  } catch (error) {
    setActionError(
      error instanceof Error
        ? error.message
        : "Could not update account status.",
    );
  } finally {
    setSavingUserId(null);
  }
}
  function handleLogout() {
    signOut();
    window.location.replace("/admin/login");
  }

  return (
    <RoleDashboardShell
      activePage={activePage}
      navItems={navigation}
      onLogout={handleLogout}
      onSelectPage={handleSelectPage}
      roleLabel="Administrator"
      user={user}
    >
      {activePage === "Overview" ? (
  <div className="role-dashboard-content">
    <div className="role-dashboard-heading">
      <p className="role-dashboard-eyebrow">
        DecisionHub administration
      </p>
      <h1>Administrator Dashboard</h1>
      <p>Monitor users, decisions, communities and platform activity.</p>
    </div>

    {summaryError && (
      <p className="role-dashboard-error" role="alert">
        {summaryError}
      </p>
    )}

    <div className="role-dashboard-cards">
      <article className="role-dashboard-card">
        <span>Total Users</span>
        <strong>
          {summaryLoading ? "..." : summary?.totalUsers ?? "—"}
        </strong>
      </article>

      <article className="role-dashboard-card">
        <span>Administrators</span>
        <strong>
          {summaryLoading ? "..." : summary?.totalAdmins ?? "—"}
        </strong>
      </article>

      <article className="role-dashboard-card">
        <span>Community Moderators</span>
        <strong>
          {summaryLoading ? "..." : summary?.totalModerators ?? "—"}
        </strong>
      </article>

      <article className="role-dashboard-card">
        <span>Decision Boards</span>
        <strong>
          {summaryLoading ? "..." : summary?.totalDecisionBoards ?? "—"}
        </strong>
      </article>

      <article className="role-dashboard-card">
        <span>Communities</span>
        <strong>
          {summaryLoading ? "..." : summary?.totalCommunities ?? "—"}
        </strong>
      </article>

      <article className="role-dashboard-card">
        <span>Polls</span>
        <strong>
          {summaryLoading ? "..." : summary?.totalPolls ?? "—"}
        </strong>
      </article>

      <article className="role-dashboard-card">
        <span>Total Votes</span>
        <strong>
          {summaryLoading ? "..." : summary?.totalVotes ?? "—"}
        </strong>
      </article>
    </div>

    <button
      className="role-dashboard-primary"
      onClick={loadSummary}
      type="button"
      disabled={summaryLoading}
    >
      {summaryLoading ? "Refreshing..." : "Refresh Statistics"}
    </button>
  </div>
      ) : activePage === "User Management" ? (
        <div className="role-dashboard-content">
          <div className="role-dashboard-heading">
            <p className="role-dashboard-eyebrow">Accounts and permissions</p>
            <h1>User Management</h1>
            <p>Assign regular-user, moderator, and administrator roles.</p>
          </div>
          {actionError && <p className="role-dashboard-error" role="alert">{actionError}</p>}
          {loadingError && <p className="role-dashboard-error" role="alert">{loadingError}</p>}
          {isLoading ? (
            <p role="status">Loading platform users...</p>
          ) : (
            <div className="role-dashboard-table-wrap">
              <table className="role-dashboard-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Account</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((listedUser) => (
                    <tr key={listedUser.id}>
                      <td>{listedUser.name}</td>
                      <td>{listedUser.email}</td>
                      <td>
                        <select
                          aria-label={`Role for ${listedUser.email}`}
                          disabled={
                            listedUser.email === user?.email ||
                            savingUserId === listedUser.id
                          }
                          onChange={(event) =>
                            handleRoleChange(listedUser, event.target.value)
                          }
                          value={listedUser.role}
                        >
                          {roles.map((role) => (
                            <option key={role} value={role}>
                              {role.replaceAll("_", " ")}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
  <span>{listedUser.enabled ? "Enabled" : "Disabled"}</span>

  <button
    type="button"
    disabled={
      listedUser.email === user?.email ||
      savingUserId === listedUser.id
    }
    onClick={() =>
      handleAccountStatusChange(listedUser, !listedUser.enabled)
    }
  >
    {savingUserId === listedUser.id
      ? "Updating..."
      : listedUser.enabled
        ? "Disable"
        : "Enable"}
  </button>
</td>
                    </tr>
                  ))}
                  {!users.length && (
                    <tr>
                      <td colSpan="4">No users found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
            ) : activePage === "Content Moderation" ? (
        <ModerationReports />
      ) : activePage === "System Logs" ? (
        <SystemLogs />
      ) : activePage === "My Profile" ? (
        <MyProfile />
      ) : null}
    </RoleDashboardShell>
  );
}

export default AdminDashboard;
