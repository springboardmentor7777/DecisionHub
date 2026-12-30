
import { useEffect, useRef, useState } from "react";
import { Pencil, LogOut } from "lucide-react";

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
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const [globalSearch, setGlobalSearch] = useState("");
  const displayName = user?.name || user?.email || "Member";
  const avatar = displayName.slice(0, 1).toUpperCase();

  useEffect(() => {
    function handleClickOutside(event) {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setProfileOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  function handleProfileUpdate() {
    setProfileOpen(false);
    setActivePage("My Profile");
  }

  function handleLogout() {
    setProfileOpen(false);
    onLogout();
  }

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
          {menuItems
            .filter((item) => item !== "My Profile")
            .map((item) => {
              const index = menuItems.indexOf(item);

              return (
                <button
                  key={item}
                  className={`dh-menu-item ${
                    activePage === item ? "active" : ""
                  }`}
                  type="button"
                  onClick={() => setActivePage(item)}
                >
                  <span className="dh-menu-icon">
                    {menuIcons[index]}
                  </span>
                  {item}
                </button>
              );
            })}
        </nav>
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
            <input
  placeholder="Search decisions..."
  value={globalSearch}
  onChange={(event) => {
    const value = event.target.value;
    setGlobalSearch(value);

    if (value.trim()) {
      setActivePage("My Decisions");
    }
  }}
/>

            <button
              type="button"
              className="dh-bell"
              aria-label="Open notifications"
              onClick={() => setActivePage("Notifications")}
            >
              ♧
            </button>

            <div
              className="dh-profile-wrapper"
              ref={profileRef}
            >
              <button
                type="button"
                className="dh-profile-button"
                aria-label="Open profile menu"
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                onClick={() =>
                  setProfileOpen((open) => !open)
                }
              >
                {avatar}
              </button>

              {profileOpen && (
                <div className="dh-profile-dropdown" role="menu">
                  <div className="dh-dropdown-user">
                    <div className="dh-dropdown-avatar">
                      {avatar}
                    </div>

                    <div className="dh-dropdown-details">
                      <strong>{displayName}</strong>
                      <span>{user?.email || ""}</span>
                      <small>User Account</small>
                    </div>
                  </div>

                  <div className="dh-dropdown-divider" />

                  <button
                    type="button"
                    className="dh-dropdown-item"
                    role="menuitem"
                    onClick={handleProfileUpdate}
                  >
                    <Pencil size={17} />
                    Update Profile
                  </button>

                  <button
                    type="button"
                    className="dh-dropdown-item logout"
                    role="menuitem"
                    onClick={handleLogout}
                  >
                    <LogOut size={17} />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <section className="dh-content">
          {activePage === "My Decisions" ? (
            <DecisionBoards initialSearch={globalSearch} />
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
