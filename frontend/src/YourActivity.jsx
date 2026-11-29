
import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "./supabaseClient";

function YourActivity() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [balance, setBalance] = useState(0);
  const [totalComplaints, setTotalComplaints] = useState(0);
  const [normalComplaintsToday, setNormalComplaintsToday] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadActivity() {
      try {
        const savedSession =
          JSON.parse(localStorage.getItem("utilmos_session") || "null") ||
          JSON.parse(sessionStorage.getItem("utilmos_session") || "null");

        if (
          !savedSession?.access_token ||
          !savedSession?.refresh_token ||
          !savedSession?.profile
        ) {
          navigate("/", { replace: true });
          return;
        }

        const { data: authData, error: authError } =
          await supabase.auth.setSession({
            access_token: savedSession.access_token,
            refresh_token: savedSession.refresh_token,
          });

        if (authError || !authData.session) {
          throw new Error("Your session has expired. Please sign in again.");
        }

        if (!active) return;
        setProfile(savedSession.profile);

        const userId = authData.session.user.id;

        let tokenBalance = 0;

        // Only faculty can use E-tokens, so students don't need this request.
        if (savedSession.profile.role === "faculty") {
          const { data: tokenData, error: tokenError } = await supabase
            .from("user_tokens")
            .select("balance")
            .eq("user_id", userId)
            .single();

          if (tokenError) throw tokenError;
          tokenBalance = tokenData.balance;
        }

        const { data: complaintData, error: complaintError } =
          await supabase
            .from("complaints")
            .select("id, priority, created_at")
            .eq("user_id", userId);

        if (complaintError) throw complaintError;

        const complaints = complaintData || [];

        const dhakaDate = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Dhaka",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date());

        const dayStart = new Date(`${dhakaDate}T00:00:00+06:00`);
        const dayEnd = new Date(dayStart.getTime() + 86400000);

        const todayNormalCount = complaints.filter((complaint) => {
          const createdAt = new Date(complaint.created_at);

          return (
            complaint.priority === "normal" &&
            createdAt >= dayStart &&
            createdAt < dayEnd
          );
        }).length;

        if (!active) return;

                setBalance(tokenBalance);
        setTotalComplaints(complaints.length);
        setNormalComplaintsToday(todayNormalCount);
      } catch (err) {
        console.error("Activity page error:", err);

        if (active) {
          setError(err.message || "Unable to load your activity.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadActivity();

    return () => {
      active = false;
    };
  }, [navigate]);

  async function handleLogout() {
    await supabase.auth.signOut();
    localStorage.removeItem("utilmos_session");
    sessionStorage.removeItem("utilmos_session");
    navigate("/", { replace: true });
  }

  if (loading) {
    return (
      <main className="dashboard-loading">
        <div className="dashboard-loading-card">
          <div className="loading-spinner" />
          <p>Preparing your activity...</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="dashboard-loading">
        <div className="dashboard-loading-card">
          <h2>Unable to load your activity</h2>
          <p>{error}</p>
          <button
            className="dashboard-primary-button"
            onClick={handleLogout}
          >
            Return to sign in
          </button>
        </div>
      </main>
    );
  }

  const firstName =
    profile?.full_name?.trim().split(/\s+/)[0] || "User";

  const accountType =
    profile?.role?.toLowerCase() === "faculty" ? "Faculty" : "Student";

  const remaining = Math.max(0, 2 - normalComplaintsToday);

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

          <Link className="dashboard-nav-item active" to="/usage-limits">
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

          <button className="sidebar-logout" onClick={handleLogout}>
            <span>↪</span> Sign out
          </button>
        </div>
      </aside>

      <section className="dashboard-main">
        <header className="dashboard-topbar">
          <div>
            <h1>Usage & Limits</h1>
          </div>

          <div className="account-type-display">
            <span className="account-type-dot" />
            <span>Account Type:</span>
            <strong>{accountType}</strong>
          </div>
        </header>

        <div className="dashboard-workspace">
          <section className="dashboard-stats">
           <div className="stats-heading">
            <span>USAGE OVERVIEW</span>
            </div>

            <div className="stats-grid">
              {accountType === "Faculty" && (
                <div className="stat-item">
                  <div className="stat-icon token-icon">✦</div>
                  <span className="stat-label">E-token balance</span>
                  <strong>{balance}</strong>
                  <small>Available tokens</small>
                </div>
              )}

              <div className="stat-item">
                <div className="stat-icon complaints-icon">▤</div>
                <span className="stat-label">Total complaints</span>
                <strong>{totalComplaints}</strong>
                <small>All submissions</small>
              </div>

              <div className="stat-item">
                <div className="stat-icon remaining-icon">✓</div>
                <span className="stat-label">
                  Normal complaint remaining
                </span>
                <strong>
                  {remaining}
                  <span className="stat-unit">/ 2</span>
                </strong>
                <small>Available today</small>
              </div>

              {accountType === "Faculty" && (
                <div className="stat-item">
                  <div className="stat-icon emergency-icon">!</div>
                  <span className="stat-label">Emergency cost</span>
                  <strong>10</strong>
                  <small>E-tokens per submission</small>
                </div>
              )}
            </div>
          </section>
        </div>

        <footer className="dashboard-footer">
          <span>© {new Date().getFullYear()} UtilMOS</span>
          <span>University Utility Management System</span>
        </footer>
      </section>
    </main>
  );
}

export default YourActivity;
