import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "./supabaseClient";
import DashboardLayout from "./DashboardLayout";
import OverviewGuide from "./OverviewGuide";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

function Dashboard() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [greeting, setGreeting] = useState(getGreeting);

  useEffect(() => {
    const updateGreeting = () => setGreeting(getGreeting());
    const intervalId = window.setInterval(updateGreeting, 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      try {
        const savedSession =
          JSON.parse(localStorage.getItem("utilmos_session") || "null") ||
          JSON.parse(sessionStorage.getItem("utilmos_session") || "null");

        if (!savedSession?.access_token || !savedSession?.refresh_token || !savedSession?.profile) {
          navigate("/", { replace: true });
          return;
        }

        const { data: authData, error: authError } = await supabase.auth.setSession({
          access_token: savedSession.access_token,
          refresh_token: savedSession.refresh_token,
        });

        if (authError || !authData.session) {
          throw new Error("Your session has expired. Please sign in again.");
        }

        if (!active) return;
        setProfile(savedSession.profile);
      } catch (err) {
        console.error("Dashboard error:", err);
        if (active) setError(err.message || "Unable to load dashboard.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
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
          <p>Preparing your UtilMOS dashboard...</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="dashboard-loading">
        <div className="dashboard-loading-card">
          <h2>Unable to load dashboard</h2>
          <p>{error}</p>
          <button className="dashboard-primary-button" onClick={handleLogout}>Return to sign in</button>
        </div>
      </main>
    );
  }

  const firstName = profile?.full_name?.trim().split(/\s+/)[0] || "User";


return (
  <DashboardLayout
    profile={profile}
    greeting={greeting}
    onLogout={handleLogout}
  >
        <OverviewGuide role={profile?.role} />
  </DashboardLayout>
);

}

export default Dashboard;
