import { useCallback, useState } from "react";
import { useAuth } from "../auth/useAuth.js";
import { changeUserRole, getAdminUsers } from "../services/authApi.js";
import RoleDashboardShell from "./RoleDashboardShell.jsx";

const navigation = [
  { name: "Overview", icon: "⌂" },
  { name: "User Management", icon: "♙" },
];

const roles = ["USER", "COMMUNITY_MODERATOR", "ADMIN"];

function AdminDashboard() {
  const { signOut, token, user } = useAuth();
  const [activePage, setActivePage] = useState("Overview");
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingError, setLoadingError] = useState("");
  const [actionError, setActionError] = useState("");
  const [savingUserId, setSavingUserId] = useState(null);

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

  function handleLogout() {
    signOut();
    window.location.replace("/admin/login");
  }

  const roleCounts = users.reduce(
    (counts, listedUser) => {
      counts[listedUser.role] = (counts[listedUser.role] || 0) + 1;
      return counts;
    },
    { USER: 0, COMMUNITY_MODERATOR: 0, ADMIN: 0 },
  );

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
            <p className="role-dashboard-eyebrow">DecisionHub administration</p>
            <h1>Administrator Dashboard</h1>
            <p>Manage platform accounts and access roles.</p>
          </div>
          <div className="role-dashboard-cards">
            <article className="role-dashboard-card">
              <span>Platform users</span>
              <strong>{users.length || "—"}</strong>
              <button onClick={() => handleSelectPage("User Management")} type="button">
                Open user management
              </button>
            </article>
            <article className="role-dashboard-card">
              <span>Administrator access</span>
              <strong>{roleCounts.ADMIN || "—"}</strong>
              <small>Count available after loading user list</small>
            </article>
            <article className="role-dashboard-card">
              <span>Moderator access</span>
              <strong>{roleCounts.COMMUNITY_MODERATOR || "—"}</strong>
              <small>Count available after loading user list</small>
            </article>
          </div>
          <button className="role-dashboard-primary" onClick={loadUsers} type="button">
            Refresh platform user count
          </button>
          {loadingError && <p className="role-dashboard-error" role="alert">{loadingError}</p>}
        </div>
      ) : (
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
                      <td>{listedUser.enabled ? "Enabled" : "Disabled"}</td>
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
      )}
    </RoleDashboardShell>
  );
}

export default AdminDashboard;
