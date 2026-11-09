
import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "./supabaseClient";

function ComplaintHistory() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadHistory() {
      try {
        const savedSession =
          JSON.parse(localStorage.getItem("utilmos_session") || "null") ||
          JSON.parse(sessionStorage.getItem("utilmos_session") || "null");

        if (!savedSession?.access_token || !savedSession?.refresh_token || !savedSession?.profile) {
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

        const { data, error: historyError } = await supabase
          .from("complaints")
          .select("id, title, description, priority, status, category, building, floor, room_number, assigned_department, tokens_spent, created_at, resolved_at, resolution_note")
          .eq("user_id", authData.session.user.id)
          .order("created_at", { ascending: false });

        if (historyError) throw historyError;

        if (active) setComplaints(data || []);
      } catch (err) {
        console.error("Complaint history error:", err);
        if (active) setError(err.message || "Unable to load complaint history.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadHistory();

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

  const firstName = profile?.full_name?.trim().split(/\s+/)[0] || "User";

  if (loading) {
    return (
      <main className="dashboard-loading">
        <div className="dashboard-loading-card">
          <div className="loading-spinner" />
          <p>Loading your complaint history...</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="dashboard-loading">
        <div className="dashboard-loading-card">
          <h2>Unable to load history</h2>
          <p>{error}</p>
          <button className="dashboard-primary-button" onClick={handleLogout}>
            Return to sign in
          </button>
        </div>
      </main>
    );
  }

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

          <Link className="dashboard-nav-item active" to="/complaints">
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
              <span>{profile?.role || "Student"}</span>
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
            <h1>My Complaints</h1>
            <p>View the complete history of your campus complaints.</p>
          </div>

        </header>

        <section className="history-card">
          <div className="history-card-heading">
            <div>
              <h2>Complaint History</h2>
            </div>
            <span className="recent-count">{complaints.length} total</span>
          </div>

          {complaints.length === 0 ? (
            <div className="empty-complaints">
              <div className="empty-complaints-icon">▤</div>
              <strong>No complaints yet</strong>
              <p>Your submitted complaints will appear here.</p>
               <Link className="history-submit-link" to="/submit-complaint">
                       Submit your first complaint →
              </Link>
            </div>
          ) : (
            <div className="history-list">
              {complaints.map((complaint) => {
                const isOpen = openId === complaint.id;

                const when = (value) =>
                  new Date(value).toLocaleString("en-GB", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: true,
                    timeZone: "Asia/Dhaka",
                  });

                const location =
                  [
                    complaint.building,
                    complaint.floor,
                    complaint.room_number
                      ? `Room ${complaint.room_number}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(", ") || "Not specified";

                return (
                  <article
                    className={`history-item hx-item${isOpen ? " open" : ""}`}
                    key={complaint.id}
                  >
                    <button
                      type="button"
                      className="hx-row"
                      onClick={() => setOpenId(isOpen ? null : complaint.id)}
                      aria-expanded={isOpen}
                    >
                      <div className="complaint-list-symbol">▤</div>
                      <strong className="hx-title">{complaint.title}</strong>
                      {profile?.role === "faculty" && (
                        <span
                          className={`priority-badge ${
                            complaint.priority === "emergency"
                              ? "priority-emergency"
                              : "priority-normal"
                          }`}
                        >
                          {complaint.priority}
                        </span>
                      )}
                      <span className={`status-badge status-${complaint.status}`}>
                        {complaint.status.replace("_", " ")}
                      </span>
                      <span className="hx-chevron">{isOpen ? "▾" : "▸"}</span>
                    </button>

                    {isOpen && (
                      <div className="hx-details">
                        <div className="profile-grid">
                          <div className="profile-field profile-field-wide">
                            <span className="profile-label">Description</span>
                            <span className="profile-value hx-pre">
                              {complaint.description}
                            </span>
                          </div>

                          <div className="profile-field">
                            <span className="profile-label">Status</span>
                            <span className="profile-value hx-capitalize">
                              {complaint.status.replace("_", " ")}
                            </span>
                          </div>

                          {profile?.role === "faculty" && (
                            <div className="profile-field">
                              <span className="profile-label">Priority</span>
                              <span className="profile-value hx-capitalize">
                                {complaint.priority}
                              </span>
                            </div>
                          )}

                          <div className="profile-field">
                            <span className="profile-label">Submitted on</span>
                            <span className="profile-value">
                              {when(complaint.created_at)}
                            </span>
                          </div>

                          <div className="profile-field">
                            <span className="profile-label">Category</span>
                            <span className="profile-value">
                              {complaint.category || "-"}
                            </span>
                          </div>

                          <div className="profile-field">
                            <span className="profile-label">Department</span>
                            <span className="profile-value">
                              {complaint.assigned_department || "Not assigned yet"}
                            </span>
                          </div>

                          <div className="profile-field">
                            <span className="profile-label">Location</span>
                            <span className="profile-value">{location}</span>
                          </div>

                          {complaint.tokens_spent > 0 && (
                            <div className="profile-field">
                              <span className="profile-label">E-tokens spent</span>
                              <span className="profile-value">
                                {complaint.tokens_spent}
                              </span>
                            </div>
                          )}

                          {complaint.resolved_at && (
                            <div className="profile-field">
                              <span className="profile-label">Resolved on</span>
                              <span className="profile-value">
                                {when(complaint.resolved_at)}
                              </span>
                            </div>
                          )}

                          {complaint.resolution_note && (
                            <div className="profile-field profile-field-wide">
                              <span className="profile-label">Crew note</span>
                              <span className="profile-value hx-pre">
                                {complaint.resolution_note}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <footer className="dashboard-footer">
          <span>© {new Date().getFullYear()} UtilMOS</span>
          <span>University Utility Management System</span>
        </footer>
      </section>
    </main>
  );
}

export default ComplaintHistory;
