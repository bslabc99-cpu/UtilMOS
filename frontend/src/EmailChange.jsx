import { useState } from "react";
import { apiFetch } from "./portal";

export function isInternalEmail(email) {
  return !email || email.endsWith("@internal.utilmos.example");
}

function EmailChange({ email, onChanged }) {
  const [step, setStep] = useState("view"); // view, request, code
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  function reset() {
    setStep("view");
    setNewEmail("");
    setPassword("");
    setCode("");
    setMessage({ type: "", text: "" });
  }

  async function sendCode(event) {
    event.preventDefault();
    setMessage({ type: "", text: "" });

    if (!newEmail.trim() || !password) {
      setMessage({ type: "error", text: "Please enter the new email and your password." });
      return;
    }

    setBusy(true);
    try {
      await apiFetch("/profile/email/request", {
        method: "POST",
        body: { new_email: newEmail.trim(), password },
      });
      setPassword("");
      setStep("code");
      setMessage({
        type: "success",
        text: `A 6-digit code was sent to ${newEmail.trim()}.`,
      });
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event) {
    event.preventDefault();
    setMessage({ type: "", text: "" });

    if (!/^\d{6}$/.test(code.trim())) {
      setMessage({ type: "error", text: "Please enter the 6-digit code." });
      return;
    }

    setBusy(true);
    try {
      const result = await apiFetch("/profile/email/confirm", {
        method: "POST",
        body: { code: code.trim() },
      });
      onChanged(result.email);
      reset();
      setMessage({ type: "success", text: "Your email address was updated." });
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`profile-field${step !== "view" ? " profile-field-wide" : ""}`}>
      <span className="profile-label">Email</span>

      <div className="email-row">
        <span className="profile-value">{email || "Not set"}</span>
        {step === "view" ? (
          <button
            type="button"
            className="profile-edit-button"
            onClick={() => {
              setMessage({ type: "", text: "" });
              setStep("request");
            }}
          >
            {email ? "Change" : "Add email"}
          </button>
        ) : (
          <button
            type="button"
            className="profile-edit-button"
            onClick={reset}
            disabled={busy}
          >
            Cancel
          </button>
        )}
      </div>

      {step === "request" && (
        <form className="email-form" onSubmit={sendCode}>
          <div className="email-input-group">
            <label className="email-input-label" htmlFor="newEmailInput">
              New email address
            </label>
            <input
              id="newEmailInput"
              className="profile-input"
              type="email"
              placeholder="you@example.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              autoComplete="off"
            />
          </div>

          <div className="email-input-group">
            <label className="email-input-label" htmlFor="emailPasswordInput">
              Current password
            </label>
            <input
              id="emailPasswordInput"
              className="profile-input"
              type="password"
              placeholder="Enter your current password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>

          <button
            type="submit"
            className="dashboard-primary-button portal-small-button"
            disabled={busy}
          >
            {busy ? "Sending..." : "Send code"}
          </button>
        </form>
      )}

      {step === "code" && (
        <form className="email-form" onSubmit={confirm}>
          <div className="email-input-group">
            <label className="email-input-label" htmlFor="emailCodeInput">
              Verification code
            </label>
            <input
              id="emailCodeInput"
              className="profile-input"
              inputMode="numeric"
              placeholder="6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              maxLength={6}
              autoComplete="one-time-code"
            />
          </div>

          <button
            type="submit"
            className="dashboard-primary-button portal-small-button"
            disabled={busy}
          >
            {busy ? "Checking..." : "Confirm email"}
          </button>
        </form>
      )}

      {message.text && (
        <p className={`profile-message profile-message-${message.type} email-message`}>
          {message.text}
        </p>
      )}
    </div>
  );
}

export default EmailChange;