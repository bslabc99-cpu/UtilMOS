import { useCallback, useEffect, useState } from "react";
import PortalLayout from "./PortalLayout";
import {
  usePortalPage,
  apiFetch,
  formatDate,
  formatLocation,
} from "./portal";

function CrewHome() {
  const portal = usePortalPage("maintenance");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });
  const [note, setNote] = useState("");
  const [workingId, setWorkingId] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await apiFetch("/crew/complaints"));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    if (!portal.ready) return;
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [portal.ready, load]);

  if (portal.gate) return portal.gate;

  async function accept(id) {
    setMessage({ type: "", text: "" });
    setWorkingId(id);
    try {
      const result = await apiFetch(`/crew/complaints/${id}/accept`, {
        method: "POST",
      });
      setMessage({ type: "success", text: result.message });
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setWorkingId("");
      load();
    }
  }

  async function resolve(id) {
    setMessage({ type: "", text: "" });
    setWorkingId(id);
    try {
      const result = await apiFetch(`/crew/complaints/${id}/resolve`, {
        method: "POST",
        body: { note: note.trim() || null },
      });
      setNote("");
      setMessage({ type: "success", text: result.message });
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setWorkingId("");
      load();
    }
  }

  const job = data?.mine?.[0];
  const isBusy = data?.crew_status === "busy";

  return (
    <PortalLayout
      variant="crew"
      profile={portal.profile}
      title="My work"
      onLogout={portal.logout}
    >
      {error && <p className="profile-message profile-message-error">{error}</p>}
      {!data && !error && <p className="portal-muted">Loading...</p>}

      {message.text && (
        <p className={`profile-message profile-message-${message.type}`}>
          {message.text}
        </p>
      )}

      {data && (
        <>
          <section className="portal-card">
            <div className="portal-card-header">
              <h2 className="profile-title">Current job</h2>
              <span
                className={`crew-status crew-status-${
                  isBusy ? "busy" : "free"
                }`}
              >
                {isBusy ? "Busy" : "Free"}
              </span>
            </div>

            {!job && (
              <div className="empty-complaints">
                <div className="empty-complaints-icon">✓</div>
                <strong>No active job</strong>
                <p>Accept a complaint below when you are ready.</p>
              </div>
            )}

            {job && (
              <>
                <div className="profile-grid">
                  <div className="profile-field profile-field-wide">
                    <span className="profile-label">Title</span>
                    <span className="profile-value">{job.title}</span>
                  </div>
                  <div className="profile-field profile-field-wide">
                    <span className="profile-label">Description</span>
                    <span className="profile-value portal-pre">
                      {job.description}
                    </span>
                  </div>
                  <div className="profile-field">
                    <span className="profile-label">Location</span>
                    <span className="profile-value">{formatLocation(job)}</span>
                  </div>
                  <div className="profile-field">
                    <span className="profile-label">Priority</span>
                    <span className="profile-value portal-capitalize">
                      {job.priority}
                    </span>
                  </div>
                </div>

                <div className="profile-field portal-note-box">
                  <label className="profile-label" htmlFor="resolveNote">
                    Work note (optional)
                  </label>
                  <textarea
                    id="resolveNote"
                    className="profile-input"
                    rows={3}
                    maxLength={1000}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="What was done to fix the problem?"
                  />
                </div>

                <div className="profile-actions">
                  <button
                    type="button"
                    className="dashboard-primary-button profile-save-button"
                    onClick={() => resolve(job.id)}
                    disabled={workingId === job.id}
                  >
                    {workingId === job.id ? "Saving..." : "Mark as resolved"}
                  </button>
                </div>
              </>
            )}
          </section>

          <section className="portal-card">
            <div className="portal-card-header">
              <h2 className="profile-title">Available complaints</h2>
              <span className="recent-count">{data.available.length}</span>
            </div>

            {isBusy && (
              <p className="portal-muted">
                You are busy. Finish your current job to accept another one.
              </p>
            )}

            {data.available.length === 0 && (
              <div className="empty-complaints">
                <div className="empty-complaints-icon">▤</div>
                <strong>No complaints waiting</strong>
                <p>New complaints for your department and building appear here.</p>
              </div>
            )}

            {data.available.length > 0 && (
              <div className="complaint-list">
                {data.available.map((item) => (
                  <div className="complaint-list-item" key={item.id}>
                    <div className="complaint-list-symbol">▤</div>

                    <div className="complaint-list-details">
                      <strong>{item.title}</strong>
                      <span>
                        {formatLocation(item)} · {formatDate(item.created_at)}
                      </span>
                    </div>

                    {item.priority === "emergency" && (
                      <span className="priority-badge priority-emergency">
                        emergency
                      </span>
                    )}

                    <button
                      type="button"
                      className="dashboard-primary-button portal-small-button"
                      onClick={() => accept(item.id)}
                      disabled={isBusy || workingId === item.id}
                    >
                      Accept
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </PortalLayout>
  );
}

export default CrewHome;