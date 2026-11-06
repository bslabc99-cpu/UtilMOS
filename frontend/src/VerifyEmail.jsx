
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import "./App.css";

function VerifyEmail() {
  const location = useLocation();
  const navigate = useNavigate();

  const email =
    location.state?.email ||
    sessionStorage.getItem("pendingVerificationEmail") ||
    "";
  const [resendMessage, setResendMessage] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(60);

  const API_URL = import.meta.env.VITE_API_BASE_URL;
  useEffect(() => {
  const storageKey = `utilmos_resend_cooldown_${email}`;

  // Start the initial 60-second cooldown if one doesn't exist.
  let cooldownEnd = Number(sessionStorage.getItem(storageKey));

  if (!cooldownEnd || cooldownEnd <= Date.now()) {
    cooldownEnd = Date.now() + 60000;
    sessionStorage.setItem(storageKey, String(cooldownEnd));
  }

  const updateCountdown = () => {
    const remaining = Math.max(
      0,
      Math.ceil((cooldownEnd - Date.now()) / 1000)
    );

    setResendSeconds(remaining);
  };

  updateCountdown();

  const timer = setInterval(() => {
    updateCountdown();
  }, 1000);

  return () => clearInterval(timer);
}, [email]);

  async function handleVerify(event) {
    event.preventDefault();
    setError("");

    if (!email) {
      setError("Email address not found. Please register again.");
      return;
    }

    if (!/^\d{6,10}$/.test(token)) {
      setError("Please enter a valid verification code.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Email verification failed.");
      }

      setVerified(true);
      sessionStorage.removeItem("pendingVerificationEmail");

    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setError("");
    setResendMessage("");

    if (!email) {
      setError("Email address not found. Please register again.");
      return;
    }

    setResending(true);

    try {
      const response = await fetch(`${API_URL}/resend-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not resend verification code.");
      }

      setResendMessage(
  "A new verification code has been sent. Please check your inbox."
);

const cooldownEnd = Date.now() + 60000;

sessionStorage.setItem(
  `utilmos_resend_cooldown_${email}`,
  String(cooldownEnd)
);

setResendSeconds(60);

    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {}
  }

  return (
    <main className="verify-page">
      <Link className="verify-brand" to="/">
        <span className="utilmos-brand">UtilMOS</span>
      </Link>

      <section className="verify-card">
        {!verified ? (
          <>
            <div className="verify-icon">
              <svg viewBox="0 0 64 64" fill="none">
                <rect
                  x="7" y="13" width="50" height="38"
                  rx="7" stroke="currentColor" strokeWidth="3"
                />
                <path
                  d="M10 18L32 35L54 18"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <h1>Verify Your Email</h1>

            <p className="verify-description">
              We've sent a verification code to your email address.
              Enter the code below to verify your UtilMOS account.
            </p>

            <div className="verify-email-box">
              <span>Email Address</span>
              <strong>{email || "Email not available"}</strong>
            </div>

            <form onSubmit={handleVerify}>
              <div className="verify-input-group">
                <label htmlFor="verification-code">
                  Verification Code
                </label>

                <input
                  id="verification-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="Enter your verification code"
                  value={token}
                  onChange={(event) =>
                    setToken(
                      event.target.value.replace(/\D/g, "").slice(0, 10)
                    )
                  }
                  maxLength={10}
                  required
                />
              </div>

              {error && (
                <div className="verify-error" role="alert">
                  {error}
                </div>
              )}
              {resendMessage && (
  <div className="verify-success-message" role="status">
    {resendMessage}
  </div>
)}
              <button
                className="verify-primary-button"
                type="submit"
                disabled={loading || !email}
              >
                {loading ? "Verifying..." : "Verify Email"}
              </button>
            </form>

            <div className="verify-resend">
              Didn't receive the code?{" "}
              <button
  type="button"
  onClick={handleResend}
  disabled={resending || !email || resendSeconds > 0}
>
  {resending
    ? "Sending..."
    : resendSeconds > 0
      ? `Resend Code (${resendSeconds}s)`
      : "Resend Code"}
</button>
            </div>

            <Link className="verify-back-link" to="/register">
              Back to Registration
            </Link>
          </>
        ) : (
          <div className="verify-success">
            <div className="verify-success-icon">
              <svg viewBox="0 0 64 64" fill="none">
                <circle
                  cx="32" cy="32" r="29"
                  stroke="#22C55E" strokeWidth="4"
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

            <h1>Email Verified!</h1>

            <p>
              Your UtilMOS account has been successfully verified.
            </p>

            <strong className="verify-success-email">{email}</strong>

            <p className="verify-success-description">
              Your email address is now confirmed. You can log in
              using your university ID and password.
            </p>

            <button
              className="verify-primary-button"
              type="button"
              onClick={() =>
                navigate("/", {
                  state: { verificationSuccess: true },
                })
              }
            >
              Continue to Login
            </button>
          </div>
        )}
      </section>

      <footer className="verify-footer">
        © {new Date().getFullYear()} UtilMOS
      </footer>
    </main>
  );
}

export default VerifyEmail;
