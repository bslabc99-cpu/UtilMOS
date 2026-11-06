import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "./supabaseClient";

function SubmitComplaint() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [complaintText, setComplaintText] = useState("");
  const [emergency, setEmergency] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionMessage, setSubmissionMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function checkSession() {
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

        const { data, error } = await supabase.auth.setSession({
          access_token: savedSession.access_token,
          refresh_token: savedSession.refresh_token,
        });

        if (error || !data.session) {
          throw new Error("Your session has expired. Please sign in again.");
        }

        if (active) {
          setProfile(savedSession.profile);
        }
      } catch (err) {
        if (active) setError(err.message || "Unable to verify your session.");
      } finally {
        if (active) setLoading(false);
      }
    }

    checkSession();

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

 async function handleComplaintSubmit(event) {
  event.preventDefault();

  setSubmissionMessage("");

  const description = complaintText.trim();

  if (description.length < 10) {
    setSubmissionMessage(
      "Please describe your complaint in at least 10 characters."
    );
    return;
  }

  setSubmitting(true);

  try {
    // Get the currently authenticated Supabase session.
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      throw new Error("Your session has expired. Please sign in again.");
    }

    // Connect to the UtilMOS FastAPI backend.
    const apiBaseUrl = (
      import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
    ).replace(/\/$/, "");

    const response = await fetch(`${apiBaseUrl}/submit-complaint`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        description,
      priority: emergency ? "emergency" : "normal",
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        typeof result.detail === "string"
          ? result.detail
          : "Complaint submission failed. Please try again."
      );
    }

    setSubmissionMessage(
      `Complaint submitted successfully! Complaint ID: ${result.complaint_id}`
    );

    // Clear the form after successful submission.
    setComplaintText("");
    setEmergency(false);

  } catch (err) {
    setSubmissionMessage(
      err.message || "Something went wrong. Please try again."
    );
  } finally {
    setSubmitting(false);
  }
}

  const firstName =
    profile?.full_name?.trim().split(/\s+/)[0] || "User";

  if (loading) {
    return (
      <main className="dashboard-loading">
        <div className="dashboard-loading-card">
          <div className="loading-spinner" />
          <p>Preparing your complaint page...</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="dashboard-loading">
        <div className="dashboard-loading-card">
          <h2>Unable to load complaint page</h2>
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

          <Link className="dashboard-nav-item active" to="/submit-complaint">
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

  <button className="sidebar-logout" onClick={handleLogout}>
    <span>↪</span> Sign out
  </button>
</div>
      </aside>

      <section className="dashboard-main">
        <header className="dashboard-topbar">
          <div>
            <h1>Submit Complaint</h1>
          </div>
        </header>

        <div className="dashboard-workspace">
          <section className="complaint-card" id="submit-complaint">
            <div className="complaint-card-heading">
              <h2>Describe Your Problem</h2>
            </div>

            <form onSubmit={handleComplaintSubmit}>

  <textarea
                id="complaintText"
                value={complaintText}
                onChange={(event) => setComplaintText(event.target.value)}
                placeholder="Describe the problem in your classroom, building, or campus..."
                maxLength={5000}
                required
              />

              <div className="complaint-character-count">
                {complaintText.length}/5000 characters
              </div>
            {profile?.role === "faculty" && (
              <label className="emergency-option">
                <input
                  type="checkbox"
                  checked={emergency}
                  onChange={(event) => setEmergency(event.target.checked)}
                />
                <span className="emergency-checkbox" aria-hidden="true" />
                <span className="emergency-option-text">
                  <strong>Submit as Emergency</strong>
                  <small>Uses 10 E-tokens</small>
                </span>
                <span className="emergency-cost">−10</span>
              </label>
              )}

              <button
  className="dashboard-primary-button complaint-submit-button"
  type="submit"
  disabled={submitting}
>
  {submitting ? "Submitting..." : "Submit Complaint"}
  {!submitting && <span>→</span>}
</button>
              {submissionMessage && (
  <p
    role="status"
    aria-live="polite"
    style={{
      marginTop: "14px",
      color: submissionMessage.startsWith("Complaint submitted")
        ? "#238653"
        : "#C0392B",
      fontSize: "14px",
    }}
  >
    {submissionMessage}
  </p>
)}
            </form>

            <div className="complaint-card-footer">
              <span className="footer-shield">✓</span>
              Your complaint will be handled securely.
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

export default SubmitComplaint;