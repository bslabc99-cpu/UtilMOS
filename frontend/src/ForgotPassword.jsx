
import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "./supabaseClient";
import "./App.css";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        {
          redirectTo: `${window.location.origin}/reset-password`,
        }
      );

      if (error) throw error;

      setSuccess(true);
    } catch (err) {
      setError(err.message || "Unable to send password reset email.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page forgot-page">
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

      <section className="forgot-card">
        <div className="forgot-banner">
  <div className="forgot-banner-brand">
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

    <span>UtilMOS</span>
  </div>
</div>

        {success ? (
  <div className="verify-success">
    <div className="verify-success-icon">
      <svg viewBox="0 0 64 64" fill="none">
        <circle
          cx="32"
          cy="32"
          r="29"
          stroke="#22C55E"
          strokeWidth="4"
        />
        <path
          d="M18 32L27 41L46 22"
          stroke="#22C55E"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>

    <h1>Reset Link Sent!</h1>

    <p>
      If an account exists with that email, a password reset link
      has been sent. Please check your inbox.
    </p>

    <strong className="verify-success-email">{email}</strong>
  </div>
) : (
  <>
    <div className="forgot-heading">
      <h2>Forgot Password?</h2>
      <p>
        Enter your registered university email address. We will send you
        a link to reset your password.
      </p>
    </div>

    {error && <div className="verify-error">{error}</div>}

    <form onSubmit={handleSubmit}>
      <div className="verify-input-group">
        <label htmlFor="recovery-email">University Email</label>
        <input
          id="recovery-email"
          type="email"
          placeholder="Enter your university email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
      </div>

      <button
        type="submit"
        className="verify-primary-button"
        disabled={loading}
      >
        {loading ? "Sending..." : "Send Reset Link"}
      </button>
    </form>
  </>
)}

        <div className="forgot-back-link">
          <Link to="/">Back to Login</Link>
        </div>
      </section>

      <footer className="page-footer">
        <span>© 2026 UtilMOS</span>
      </footer>
    </main>
  );
}

export default ForgotPassword;
