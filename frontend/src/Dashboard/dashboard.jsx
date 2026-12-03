
import { useState } from "react";
import DecisionBoards from "./pages/DecisionBoards.jsx";
import OptionComparison from "./pages/OptionComparison.jsx";
import PollsVoting from "./pages/PollsVoting.jsx";
import Communities from "./pages/Communities.jsx";
import Analytics from "./pages/Analytics.jsx";
import Discussions from "./pages/Discussions.jsx";
import MyProfile from "./pages/MyProfile.jsx";
import Notifications from "./pages/Notifications.jsx";
import Overview from "./pages/Overview.jsx";
import Reports from "./pages/Reports.jsx";

function Dashboard({ onLogout, user }) {
  const [activePage, setActivePage] = useState("Overview");

  const displayName = user?.name || user?.email || "Member";
  const avatar = displayName.slice(0, 1).toUpperCase();

  const menuItems = [
    "Overview",
    "My Decisions",
    "Compare Options",
    "Polls & Voting",
    "Discussions",
    "Communities",
    "Analytics",
    "Notifications",
    "Reports",
    "My Profile",
  ];

  const menuIcons = ["⌂", "▤", "⇄", "◉", "☷", "♧", "▥", "♢", "▧", "●"];

  return (
    <div className="dh-layout">
      <aside className="dh-sidebar">
        <div className="dh-brand">
          <div className="dh-logo">D</div>
          <div>
            <h2>DecisionHub</h2>
            <span>Think. Compare. Decide.</span>
          </div>
        </div>

        <p className="dh-label">WORKSPACE</p>

        <nav className="dh-menu">
          {menuItems.filter(item => item !== "My Profile").map((item, index) => (
            <button
              key={item}
              className={`dh-menu-item ${
                activePage === item ? "active" : ""
              }`}
              type="button"
              onClick={() => setActivePage(item)}
            >
              <span className="dh-menu-icon">{menuIcons[index]}</span>
              {item}
            </button>
          ))}
        </nav>

        <div className="dh-sidebar-footer">
          <button
            className="dh-logout"
            type="button"
            onClick={onLogout}
          >
            <span></span>
            Log Out
          </button>
        </div>
      </aside>

      <main className="dh-main">
        <header className="dh-topbar">
          <div>
            <span className="dh-breadcrumb">
              Workspace / {activePage}
            </span>
            <h2>
              {activePage === "Overview" ? "Dashboard" : activePage}
            </h2>
          </div>

          <div className="dh-top-right">
            <input placeholder="Search decisions..." />

            <button
              type="button"
              className="dh-bell"
              aria-label="Open notifications"
              onClick={() => setActivePage("Notifications")}
            >
              ♧
            </button>

            <div className="dh-profile-wrapper">
              <button
                type="button"
                className="dh-profile-button"
                aria-label={`Open profile for ${displayName}`}
                onClick={() => setActivePage("My Profile")}
              >
                {avatar}
              </button>

              <div className="dh-profile-tooltip">
                 <strong>{displayName}</strong>
              </div>
            </div>
          </div>
        </header>

        <section className="dh-content">
          {activePage === "My Decisions" ? (
            <DecisionBoards />
          ) : activePage === "Compare Options" ? (
            <OptionComparison />
          ) : activePage === "Polls & Voting" ? (
            <PollsVoting />
          ) : activePage === "Communities" ? (
            <Communities />
          ) : activePage === "Discussions" ? (
            <Discussions />
          ) : activePage === "Analytics" ? (
            <Analytics />
          ) : activePage === "Notifications" ? (
            <Notifications />
          ) : activePage === "Reports" ? (
            <Reports />
          ) : activePage === "My Profile" ? (
            <MyProfile />
          ) : (
            <Overview
              onCreateDecision={() => setActivePage("My Decisions")}
            />
          )}
        </section>
      </main>
    </div>
  );
}

export default Dashboard;
