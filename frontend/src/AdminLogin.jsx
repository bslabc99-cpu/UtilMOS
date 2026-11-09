import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "./supabaseClient";
import "./App.css";

function AdminLogin() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");

    if (!username.trim() || !password) {
      setMessage("Please enter your username and password.");
      return;
    }

    setLoading(true);

    try {
      const base = (
        import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
      ).replace(/\/$/, "");

      const response = await fetch(`${base}/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password: password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Login failed. Please try again."
        );
      }

      // Make the browser's Supabase client use the new admin session.
      await supabase.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
      });

      // Admin sessions last only until the browser tab is closed.
      localStorage.removeItem("utilmos_session");
      sessionStorage.setItem(
        "utilmos_session",
        JSON.stringify({
          access_token: data.access_token,
          refresh_token: data.refresh_token,
          profile: data.profile,
          login_at: Date.now(),
        })
      );

      navigate("/admin");
    } catch (error) {
      setMessage(
        error.message || "Unable to connect to the server. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <div className="background-glow glow-one"></div>
      <div className="background-glow glow-two"></div>

      <header className="topbar">
        <Link className="brand" to="/" aria-label="UtilMOS home">
          <span className="brand-mark">
            <span></span>
            <span></span>
            <span></span>
            <span></span>
          </span>
          <span className="utilmos-brand">UtilMOS</span>
        </Link>
      </header>

      <section className="login-layout">
        <div className="welcome-panel">
          <div className="welcome-content">
            <div className="hero-brand">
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
            </div>

            <h1>A smarter way to care for your campus.</h1>

            <p className="welcome-description">
              Just report issues, follow progress, and stay connected.
            </p>
          </div>

          <div className="decorative-orbit orbit-one"></div>
          <div className="decorative-orbit orbit-two"></div>
          <div className="decorative-circle"></div>
        </div>

        <div className="form-panel">
          <div className="form-heading admin-login-heading">
            <h2>
              <span className="utilmos-brand">UtilMOS</span> Admin
            </h2>
            <p>Sign in with your administrator username.</p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label htmlFor="admin-username">Username</label>

              <div className="input-wrapper">
                <span className="input-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5 20c0-4 2.8-6 7-6s7 2 7 6" />
                  </svg>
                </span>

                <input
                  id="admin-username"
                  type="text"
                  placeholder="Enter your username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="input-group password-group">
              <label htmlFor="admin-password">Password</label>

              <div className="input-wrapper">
                <span className="input-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="4.5" y="10" width="15" height="10" rx="2" />
                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                    <path d="M12 14v2" />
                  </svg>
                </span>

                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                />

                <button
                  className="password-toggle"
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
              </div>
            </div>

            {message && (
              <div className="form-message" role="status">
                {message}
              </div>
            )}

            <button className="login-button" type="submit" disabled={loading}>
              <span>{loading ? "Signing in..." : "Sign in"}</span>
              <span className="button-arrow">{loading ? "..." : "→"}</span>
            </button>
          </form>

          <div className="register-prompt">
            <Link to="/">← Back to student / faculty / crew sign in</Link>
          </div>
        </div>
      </section>

      <footer className="page-footer">
        <span>© {new Date().getFullYear()} UtilMOS</span>
      </footer>
    </main>
  );
}

export default AdminLogin;