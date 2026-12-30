
import { useEffect, useRef, useState } from "react";
import { Pencil, LogOut } from "lucide-react";

function RoleDashboardShell({
  activePage,
  children,
  navItems,
  onLogout,
  onSelectPage,
  roleLabel,
  user,
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  const displayName = user?.name || user?.email || roleLabel;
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
    onSelectPage("My Profile");
  }

  function handleLogout() {
    setProfileOpen(false);
    onLogout();
  }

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

        <p className="dh-label">
          {roleLabel.toUpperCase()} WORKSPACE
        </p>

        <nav
          className="dh-menu"
          aria-label={`${roleLabel} navigation`}
        >
          {navItems.map((item) => (
            <button
              aria-current={
                activePage === item.name ? "page" : undefined
              }
              className={`dh-menu-item ${
                activePage === item.name ? "active" : ""
              }`}
              key={item.name}
              onClick={() => onSelectPage(item.name)}
              type="button"
            >
              <span aria-hidden="true" className="dh-menu-icon">
                {item.icon}
              </span>
              {item.name}
            </button>
          ))}
        </nav>
      </aside>

      <main className="dh-main">
        <header className="dh-topbar">
          <div>
            <span className="dh-breadcrumb">
              {roleLabel} / {activePage}
            </span>
            <h2>{activePage}</h2>
          </div>

          <div className="dh-top-right">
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
                      <small>{roleLabel}</small>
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
          {children}
        </section>
      </main>
    </div>
  );
}

export default RoleDashboardShell;
