
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "./supabaseClient";
import "./App.css";

function ResetPassword() {
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [recoveryValid, setRecoveryValid] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const checkRecoverySession = async () => {
      const url = new URL(window.location.href);
      const hasRecoveryCode = url.searchParams.has("code");
      const hashParams = new URLSearchParams(
        url.hash.replace(/^#/, "")
      );
      const hasRecoveryToken = hashParams.get("type") === "recovery";

      const { data, error: sessionError } =
        await supabase.auth.getSession();

      if (!active) return;

      if (
        !sessionError &&
        data.session &&
        (hasRecoveryCode || hasRecoveryToken)
      ) {
        setRecoveryValid(true);
      } else {
        setError(
          "This password reset link is invalid or has expired. Please request a new one."
        );
      }

      setCheckingSession(false);
    };

    checkRecoverySession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;

      if (event === "PASSWORD_RECOVERY" && session) {
        setRecoveryValid(true);
        setError("");
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError("");

    if (newPassword.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;

      setSuccess(true);
    } catch (err) {
      console.error("Password update error:", err);
      setError(err.message || "Unable to update your password.");
    } finally {
      setLoading(false);
    }
  };

  const handleReturnToLogin = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  return (
    <div className="verify-page">
      <div className="verify-brand">
        <span className="utilmos-brand">UtilMOS</span>
      </div>

      <div className="verify-card">
        {!success && <h2>Reset Your Password</h2>}

        {checkingSession ? (
          <p className="verify-description">
            Verifying your password reset link...
          </p>
        ) : success ? (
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

    <h1>Password Updated!</h1>

    <p>
      Your password has been updated successfully. You can now log in
      using your new password.
    </p>

    <button
      type="button"
      className="verify-primary-button"
      onClick={handleReturnToLogin}
    >
      Continue to Login
    </button>
  </div>
) : !recoveryValid ? (
          <>
            <div className="verify-error">{error}</div>

            <div className="verify-back-link">
              <Link to="/forgot-password">
                Request a new reset link
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="verify-description">
              Enter your new password below.
            </p>

            {error && <div className="verify-error">{error}</div>}

            <form onSubmit={handleResetPassword}>
              <div className="verify-input-group">
                <label htmlFor="new-password">New Password</label>
                <input
                  id="new-password"
                  type="password"
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>

              <div className="verify-input-group">
                <label htmlFor="confirm-password">
                  Confirm New Password
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>

              <button
                type="submit"
                className="verify-primary-button"
                disabled={loading}
              >
                {loading ? "Updating Password..." : "Update Password"}
              </button>
            </form>
          </>
        )}

        {!success && (
          <div className="verify-back-link">
            <Link to="/">Back to Login</Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default ResetPassword;
