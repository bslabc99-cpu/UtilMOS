
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./App.css";

const registrationText = {
  fullName: "Full Name",
  fullNamePlaceholder: "Enter your full name",
  heading: "Create your account",
  description: "To submit maintenance reports.",
  email: "University email",
  emailPlaceholder: "you@university.edu",
  identifier: "Student ID / Faculty Code",
  identifierPlaceholder: "Enter your student ID or faculty code",
  password: "Password",
  passwordPlaceholder: "Create a password",
  confirmPassword: "Confirm password",
  confirmPlaceholder: "Enter your password again",
  button: "Create account",
  bottomText: "Already have an account?",
  loginText: "Sign in",
};

function Registration() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [building, setBuilding] = useState("");
  const [roomNumber, setRoomNumber] = useState("");

  // Recovery states
  const [recoveryAvailable, setRecoveryAvailable] = useState(false);
  const [recoveryLoading, setRecoveryLoading] = useState(false);

  // Automatically detect the account type.
  const trimmedIdentifier = identifier.trim();
  const trimmedBuilding = building.trim();
const trimmedRoomNumber = roomNumber.trim();

const roomFloor = trimmedRoomNumber
  ? `${trimmedRoomNumber[0]}${Number(trimmedRoomNumber[0]) === 1 ? "st" : Number(trimmedRoomNumber[0]) === 2 ? "nd" : Number(trimmedRoomNumber[0]) === 3 ? "rd" : "th"} Floor`
  : "";

  let detectedType = "";

  if (/^[0-9]+$/.test(trimmedIdentifier)) {
    detectedType = "Student";
  } else if (/^[a-zA-Z]+$/.test(trimmedIdentifier)) {
    detectedType = "Faculty";
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setMessage("");
    setRecoveryAvailable(false);

    if (
  !fullName.trim() ||
  !email.trim() ||
  !trimmedIdentifier ||
  !password ||
  !confirmPassword ||
  (detectedType === "Faculty" && (!trimmedBuilding || !trimmedRoomNumber))
) {
  setMessage("Please complete all the required fields.");
  return;
}

    if (!detectedType) {
      setMessage(
        "Invalid ID or faculty code. Student IDs must contain numbers only, and faculty codes must contain letters only."
      );
      return;
    }
    if (detectedType === "Faculty") {
  if (!/^[1-9]\d*$/.test(trimmedRoomNumber)) {
    setMessage("Please enter a valid numeric room number.");
    return;
  }
}

    if (password.length < 8) {
      setMessage("Your password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Your passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/register`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
  full_name: fullName.trim(),
  email: normalizedEmail,
  identifier: trimmedIdentifier,
  account_type: detectedType.toLowerCase(),
  password: password,
  building: detectedType === "Faculty" ? trimmedBuilding : null,
  floor: detectedType === "Faculty" ? roomFloor : null,
  room_number: detectedType === "Faculty" ? trimmedRoomNumber : null,
}),
        }
      );

      const data = await response.json();

      // Existing account found, but email verification is pending.
      if (
        response.status === 409 &&
        data.code === "EMAIL_VERIFICATION_PENDING"
      ) {
        setRecoveryAvailable(true);
        setMessage(
          data.detail ||
            "Your account exists, but email verification is incomplete."
        );
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.detail ||
            data.message ||
            "Registration failed. Please try again."
        );
      }

      // Save the email temporarily for the verification page.
      sessionStorage.setItem(
        "pendingVerificationEmail",
        normalizedEmail
      );

      // Redirect to the existing OTP verification page.
      navigate("/verify-email", {
        state: {
          email: normalizedEmail,
        },
      });
    } catch (error) {
      setMessage(
        error.message ||
          "Unable to connect to the server. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // Continue verification for an existing unverified account.
  async function handleContinueVerification() {
    if (!detectedType || !trimmedIdentifier || !email.trim()) {
      setMessage("Please check your ID and email address.");
      return;
    }

    setRecoveryLoading(true);
    setMessage("");

    try {
      const normalizedEmail = email.trim().toLowerCase();

      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/continue-verification`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            identifier: trimmedIdentifier,
            account_type: detectedType.toLowerCase(),
            email: normalizedEmail,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail ||
            data.message ||
            "Could not continue email verification."
        );
      }

      // Save the existing account email temporarily.
      sessionStorage.setItem(
        "pendingVerificationEmail",
        normalizedEmail
      );

      // Reuse the existing OTP verification page.
      navigate("/verify-email", {
        state: {
          email: normalizedEmail,
        },
      });
    } catch (error) {
      setMessage(
        error.message ||
          "Unable to request a new verification code. Please try again."
      );
    } finally {
      setRecoveryLoading(false);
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

      <section className="login-layout registration-layout">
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

            <h1>A smarter way to care for your campus.</h1>

            <p className="welcome-description">
              Just report issues, follow progress, and stay connected.
            </p>
          </div>

          <div className="decorative-orbit orbit-one"></div>
          <div className="decorative-orbit orbit-two"></div>
          <div className="decorative-circle"></div>
        </div>

        <div className="form-panel registration-form-panel">
          <div className="form-heading">
            <h2>{registrationText.heading}</h2>
            <p>{registrationText.description}</p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label htmlFor="full-name">
                {registrationText.fullName}
              </label>

              <div className="input-wrapper">
                <span className="input-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="8" r="3.5" />
                    <path d="M5 20c0-4 2.8-6 7-6s7 2 7 6" />
                  </svg>
                </span>

                <input
                  id="full-name"
                  type="text"
                  placeholder={registrationText.fullNamePlaceholder}
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  autoComplete="name"
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="registration-email">
                {registrationText.email}
              </label>

              <div className="input-wrapper">
                <span className="input-icon">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
                    <path d="m4.5 7 7.5 6 7.5-6" />
                  </svg>
                </span>

                <input
                  id="registration-email"
                  type="email"
                  placeholder={registrationText.emailPlaceholder}
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setRecoveryAvailable(false);
                    setMessage("");
                  }}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label htmlFor="university-identifier">
                {registrationText.identifier}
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
                  id="university-identifier"
                  type="text"
                  placeholder={registrationText.identifierPlaceholder}
                  value={identifier}
                  onChange={(event) => {
                    setIdentifier(event.target.value);
                    setMessage("");
                    setRecoveryAvailable(false);
                  }}
                  autoComplete="off"
                  required
                />
              </div>

              <div className="account-detection">
                {!trimmedIdentifier ? (
                  <span className="detection-placeholder">
                    &nbsp;
                  </span>
                ) : detectedType === "Student" ? (
                  <span className="detection-success">
                    ✓ Account type: Student
                  </span>
                ) : detectedType === "Faculty" ? (
                  <span className="detection-success">
                    ✓ Account type: Faculty
                  </span>
                ) : (
                  <span className="detection-error">
                    ✕ Numbers only for students, letters only for faculty
                  </span>
                )}
              </div>
            </div>
                        {detectedType === "Faculty" && (
              <>
                <div className="input-group">
                  <label htmlFor="faculty-building">Building</label>

                  <div className="input-wrapper">
                    <input
                      id="faculty-building"
                      type="text"
                      placeholder="Example: Building 2"
                      value={building}
                      onChange={(event) => setBuilding(event.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="input-group">
                  <label htmlFor="faculty-room">Room Number</label>

                  <div className="input-wrapper">
                    <input
                      id="faculty-room"
                      type="text"
                      inputMode="numeric"
                      placeholder="Example: 302"
                      value={roomNumber}
                      onChange={(event) => setRoomNumber(event.target.value)}
                      required
                    />
                  </div>

                  {roomNumber.trim() &&
                    /^[1-9]\d*$/.test(roomNumber.trim()) && (
                      <div className="account-detection">
                        <span className="detection-success">
                          ✓ Floor: {roomFloor}
                        </span>
                      </div>
                    )}
                </div>
              </>
            )}

            <div className="input-group">
              <label htmlFor="registration-password">
                {registrationText.password}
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
                  id="registration-password"
                  type={showPassword ? "text" : "password"}
                  placeholder={registrationText.passwordPlaceholder}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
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

            <div className="input-group">
              <label htmlFor="confirm-password">
                {registrationText.confirmPassword}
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
                  id="confirm-password"
                  type={showPassword ? "text" : "password"}
                  placeholder={registrationText.confirmPlaceholder}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  required
                />
              </div>
            </div>

            {message && (
              <div className="form-message" role="status">
                {message}
              </div>
            )}

            {recoveryAvailable && (
              <div className="verification-pending-notice">
                <div className="verification-pending-title">
                  Email verification pending
                </div>

                <p>
                  You already have an account with this ID. Continue
                  verification to receive a new code in your registered email.
                </p>

                <button
                  type="button"
                  className="verification-recovery-button"
                  onClick={handleContinueVerification}
                  disabled={recoveryLoading}
                >
                  {recoveryLoading
                    ? "Requesting verification code..."
                    : "Continue Email Verification"}
                </button>
              </div>
            )}

            <button
              className="login-button"
              type="submit"
              disabled={loading || recoveryLoading}
            >
              <span>
                {loading ? "Creating account..." : registrationText.button}
              </span>
              <span className="button-arrow">
                {loading ? "..." : "→"}
              </span>
            </button>
          </form>

          <div className="register-prompt">
            {registrationText.bottomText}{" "}
            <Link to="/">{registrationText.loginText}</Link>
          </div>
        </div>
      </section>

      <footer className="page-footer">
        <span>© {new Date().getFullYear()} CampusCare</span>
      </footer>
    </main>
  );
}

export default Registration;
