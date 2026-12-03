function RoleDashboardShell({
  activePage,
  children,
  navItems,
  onLogout,
  onSelectPage,
  roleLabel,
  user,
}) {
  const displayName = user?.name || user?.email || roleLabel;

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
        <p className="dh-label">{roleLabel.toUpperCase()} WORKSPACE</p>
        <nav className="dh-menu" aria-label={`${roleLabel} navigation`}>
          {navItems.map((item) => (
            <button
              aria-current={activePage === item.name ? "page" : undefined}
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
        <div className="dh-user">
          <div className="dh-avatar">{displayName.slice(0, 1).toUpperCase()}</div>
          <div className="role-dashboard-user">
            <strong>{displayName}</strong>
            <span>{roleLabel}</span>
          </div>
          <button className="dh-logout" onClick={onLogout} type="button">
            Log out
          </button>
        </div>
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
            <div className="dh-avatar">{displayName.slice(0, 1).toUpperCase()}</div>
          </div>
        </header>
        <section className="dh-content">{children}</section>
      </main>
    </div>
  );
}

export default RoleDashboardShell;
