
import { Link } from "react-router-dom";

function DashboardLayout({ profile, greeting, title, onLogout, children }) {
  const firstName =
    profile?.full_name?.trim().split(/\s+/)[0] || "User";

  return (
    <main className="dashboard-page">
      <aside className="dashboard-sidebar">
        <Link to="/dashboard" className="dashboard-brand">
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

        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="dashboard-navigation">
          <Link className="dashboard-nav-item" to="/dashboard">
            <span className="nav-icon">⌂</span>
            <span>Overview</span>
          </Link>

          <Link className="dashboard-nav-item" to="/submit-complaint">
            <span className="nav-icon">＋</span>
            <span>Submit complaint</span>
          </Link>

          <Link className="dashboard-nav-item" to="/usage-limits">
            <span className="nav-icon">▥</span>
            <span>Usage & Limits</span>
          </Link>

          <Link className="dashboard-nav-item" to="/complaints">
            <span className="nav-icon">▤</span>
            <span>My complaints</span>
          </Link>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="sidebar-avatar">
              {firstName.charAt(0).toUpperCase()}
            </div>

            <div className="sidebar-user-info">
              <strong>{profile?.full_name || "User"}</strong>
            </div>
          </div>

          <Link to="/profile" className="sidebar-profile-link">
            <span>♙</span>
            <span>My Profile</span>
          </Link>

          <button className="sidebar-logout" onClick={onLogout}>
            <span>↪</span> Sign out
          </button>
        </div>
      </aside>

      <section className="dashboard-main">
        <header className="dashboard-topbar">
          <div>
            <h1>{title || `${greeting}, ${firstName}!`}</h1>
          </div>
        </header>

        <div className="dashboard-workspace">
          {children}
        </div>

        <footer className="dashboard-footer">
          <span>© {new Date().getFullYear()} UtilMOS</span>
          <span>University Utility Management System</span>
        </footer>
      </section>
    </main>
  );
}

export default DashboardLayout;
