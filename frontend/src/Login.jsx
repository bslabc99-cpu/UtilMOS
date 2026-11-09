import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./App.css";

// Edit these texts whenever you want.
const pageText = {
  brand: "UtilMOS",
  heading: "Welcome back",
  description: "Sign in to access your campus account.",
  identifierLabel: "University ID / Access Code",
  identifierPlaceholder: "Enter your ID or access code",
  passwordLabel: "Password",
  passwordPlaceholder: "Enter your password",
  remember: "Remember me",
  forgot: "Forgot password?",
  button: "Sign in",
  bottomText: "Don't have an account?",
  registerText: "Create an account",
  sideHeading: "A smarter way to care for your campus.",
  sideDescription:
    "Just report issues, follow progress, and stay connected.",
};

function App() {
  const [showPassword, setShowPassword] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [message, setMessage] = useState("");
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

async function handleSubmit(event) {
  event.preventDefault();
  setMessage("");

  if (!identifier.trim() || !password) {
    setMessage("Please enter your university ID or access code and password.");
    return;
  }

  setLoading(true);

  try {
    const response = await fetch(
      `${import.meta.env.VITE_API_BASE_URL}/login`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password: password,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || data.message || "Login failed. Please try again."
      );
    }

    // Keep the session according to the Remember me option.
    localStorage.removeItem("utilmos_session");
    sessionStorage.removeItem("utilmos_session");

    const storage = remember ? localStorage : sessionStorage;

    storage.setItem(
      "utilmos_session",
      JSON.stringify({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        profile: data.profile,
        login_at: Date.now(),
      })
    );

    setMessage("Login successful!");

      // Crew members go to their own work page.
    if (data.profile?.role === "maintenance") {
      navigate("/crew");
    } else {
      navigate("/dashboard");
    }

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
        <Link className="brand" to="/" aria-label="CampusCare home">
          <span className="brand-mark">
            <span></span>
            <span></span>
            <span></span>
            <span></span>
          </span>
          <span className="utilmos-brand">{pageText.brand}</span>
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
                <path
                  d="M5 18L32 7L59 18L32 29L5 18Z"
                  fill="#A5E8BB"
                />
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
                <path
                  d="M32 29V54"
                  stroke="#174A38"
                  strokeWidth="2"
                />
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

            <h1>{pageText.sideHeading}</h1>

            <p className="welcome-description">
              {pageText.sideDescription}
            </p>
          </div>

          <div className="decorative-orbit orbit-one"></div>
          <div className="decorative-orbit orbit-two"></div>
          <div className="decorative-circle"></div>
        </div>

        <div className="form-panel">
          <div className="form-heading">
            <h2>{pageText.heading}</h2>
            <p>{pageText.description}</p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label htmlFor="identifier">
                {pageText.identifierLabel}
              </label>

              <div className="input-wrapper">
                <span className="input-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
                    <circle cx="9" cy="10" r="2" />
                    <path d="M6 16c.7-1.5 1.7-2.2 3-2.2s2.3.7 3 2.2M14.5 9h3M14.5 13h3" />
                  </svg>
                </span>

                <input
                  id="identifier"
                  type="text"
                  placeholder={pageText.identifierPlaceholder}
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="input-group password-group">
              <label htmlFor="password">
                {pageText.passwordLabel}
              </label>

              <div className="input-wrapper">
                <span className="input-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="4.5" y="10" width="15" height="10" rx="2" />
                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                    <path d="M12 14v2" />
                  </svg>
                </span>

                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder={pageText.passwordPlaceholder}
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
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M3 3l18 18" />
                      <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                      <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5 0 8.5 4.5 9.5 7-.4 1-1.3 2.3-2.6 3.5" />
                      <path d="M6.2 6.2C3.9 7.7 2.7 10 2.5 12c1 2.5 4.5 7 9.5 7 1 0 2-.2 2.9-.5" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div className="form-options">
              <label className="remember-option">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                />
                <span className="custom-checkbox"></span>
                {pageText.remember}
              </label>

              <Link to="/forgot-password" className="forgot-link">
                {pageText.forgot}
              </Link>
            </div>

            {message && (
              <div className="form-message" role="status">
                {message}
              </div>
            )}

            <button
  className="login-button"
  type="submit"
  disabled={loading}
>
  <span>{loading ? "Signing in..." : pageText.button}</span>
  <span className="button-arrow">
    {loading ? "..." : "→"}
  </span>
</button>
          </form>

          <div className="register-prompt" id="register">
            {pageText.bottomText}{" "}
            <Link to="/register">{pageText.registerText}</Link>
          </div>
        </div>
      </section>

      <footer className="page-footer">
        <span>© {new Date().getFullYear()} {pageText.brand}</span>
      </footer>
    </main>
  );
}

export default App;
