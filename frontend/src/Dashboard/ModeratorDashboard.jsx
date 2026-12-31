import { useEffect, useState } from "react";
import { useAuth } from "../auth/useAuth.js";
import { getModeratorStatus } from "../services/authApi.js";
import Communities from "./pages/Communities.jsx";
import Discussions from "./pages/Discussions.jsx";
import ModerationReports from "./pages/ModerationReports.jsx";
import ModeratorPolls from "./pages/ModeratorPolls.jsx";
import RoleDashboardShell from "./RoleDashboardShell.jsx";
import MyProfile from "./pages/MyProfile.jsx";
const navigation = [
  { name: "Overview", icon: "⌂" },
  { name: "Communities", icon: "♧" },
  { name: "Discussions", icon: "☷" },
  { name: "Content Moderation", icon: "⚑" },
  { name: "Poll Monitoring", icon: "◉" },
];

function ModeratorDashboard() {
  const { signOut, token, user } = useAuth();
  const [activePage, setActivePage] = useState("Overview");
  const [accessStatus, setAccessStatus] = useState({
    error: "",
    loading: true,
    message: "",
  });

  useEffect(() => {
    let active = true;
    getModeratorStatus(token)
      .then((result) => {
        if (active) {
          setAccessStatus({ error: "", loading: false, message: result.message });
        }
      })
      .catch((error) => {
        if (active) {
          setAccessStatus({
            error: error instanceof Error ? error.message : "Access check failed.",
            loading: false,
            message: "",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  function handleLogout() {
    signOut();
    window.location.replace("/moderator/login");
  }

  return (
    <RoleDashboardShell
      activePage={activePage}
      navItems={navigation}
      onLogout={handleLogout}
      onSelectPage={setActivePage}
      roleLabel="Community Moderator"
      user={user}
    >
      {activePage === "Overview" ? (
        <div className="role-dashboard-content">
          <div className="role-dashboard-heading">
            <p className="role-dashboard-eyebrow">Community workspace</p>
            <h1>Moderator Dashboard</h1>
            <p>Access community and decision-board discussion workspaces.</p>
          </div>
          <div className="role-dashboard-cards">
            <article className="role-dashboard-card">
              <span>Moderator API access</span>
              <strong>
                {accessStatus.loading
                  ? "Checking..."
                  : accessStatus.error
                    ? "Unavailable"
                    : "Active"}
              </strong>
              <small>
                {accessStatus.error || accessStatus.message || "Verifying access..."}
              </small>
            </article>
            <article className="role-dashboard-card">
              <span>Community workspace</span>
              <strong>Communities</strong>
              <button onClick={() => setActivePage("Communities")} type="button">
                Open communities
              </button>
            </article>
            <article className="role-dashboard-card">
              <span>Decision-board conversations</span>
              <strong>Discussions</strong>
              <button onClick={() => setActivePage("Discussions")} type="button">
                Open discussions
              </button>
            </article>
          </div>
          {accessStatus.error && (
            <p className="role-dashboard-error" role="alert">{accessStatus.error}</p>
          )}
               </div>
      ) : activePage === "Communities" ? (
        <Communities />
      ) : activePage === "Discussions" ? (
        <Discussions />
      ) : activePage === "Poll Monitoring" ? (
        <ModeratorPolls />
      ) : activePage === "Content Moderation" ? (
        <ModerationReports />
      ) : activePage === "My Profile" ? (
        <MyProfile />
      ) : null}
    </RoleDashboardShell>
  );
}

export default ModeratorDashboard;
