import { Link, useLocation } from "react-router-dom";
import CrewBell from "./CrewBell";

function PortalLayout({ variant, profile, title, onLogout, children }) {
  const { pathname } = useLocation();
  const isAdmin = variant === "admin";
  const firstName = profile?.full_name?.trim().split(/\s+/)[0] || "User";

  const items = isAdmin
    ? [
        {
          to: "/admin",
          icon: "▥",
          label: "Departments",
          active: !pathname.startsWith("/admin/users"),
        },
        {
          to: "/admin/users",
          icon: "♙",
          label: "Users",
          active: pathname.startsWith("/admin/users"),
        },
      ]
    : [
        {
          to: "/crew",
          icon: "▤",
          label: "My work",
          active: pathname === "/crew",
        },
      ];

  return (
    <main className="dashboard-page">
      <aside className="dashboard-sidebar">
        <Link to={isAdmin ? "/admin" : "/crew"} className="dashboard-brand">
          <svg
            className="campus-logo"
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path d="M5 18L32 7L59 18L32 29L5 18Z" fill="#A5E8BB" />
            <path
              d="M13 24V34L32 43L51 34V24"
              stroke="#A5E8BB"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M10 39C18 39 26 44 32 54C38 44 46 39 54 39V51C45 51 38 55 32 62C26 55 19 51 10 51V39Z"
              fill="#6FCF91"
            />
            <path d="M32 29V54" stroke="#174A38" strokeWidth="2" />
            <path
              d="M57 19V34"
              stroke="#A5E8BB"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="57" cy="37" r="3" fill="#A5E8BB" />
          </svg>
          <span className="utilmos-brand">UtilMOS</span>
        </Link>

        <div className="sidebar-section-label">
          {isAdmin ? "ADMINISTRATION" : "CREW WORKSPACE"}
        </div>

        <nav className="dashboard-navigation">
          {items.map((item) => (
            <Link
              key={item.to}
              className={`dashboard-nav-item${item.active ? " active" : ""}`}
              to={item.to}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="sidebar-avatar">
              {firstName.charAt(0).toUpperCase()}
            </div>
            <div className="sidebar-user-info">
              <strong>{profile?.full_name || "User"}</strong>
              <span>{isAdmin ? "Administrator" : "Crew"}</span>
            </div>
          </div>

          {!isAdmin && (
            <Link to="/crew/profile" className="sidebar-profile-link">
              <span>♙</span>
              <span>My Profile</span>
            </Link>
          )}

          <button className="sidebar-logout" onClick={onLogout}>
            <span>↪</span> Sign out
          </button>
        </div>
      </aside>

      <section className="dashboard-main">
        <header className="dashboard-topbar">
          <div>
            <h1>{title}</h1>
          </div>
          {!isAdmin && <CrewBell />}
        </header>

        <div className="dashboard-workspace">{children}</div>

        <footer className="dashboard-footer">
          <span>© {new Date().getFullYear()} UtilMOS</span>
          <span>University Utility Management System</span>
        </footer>
      </section>
    </main>
  );
}

export default PortalLayout;