import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PortalLayout from "./PortalLayout";
import {
  usePortalPage,
  apiFetch,
  formatDate,
  formatLocation,
  statusLabel,
} from "./portal";

function Field({ label, wide, children }) {
  return (
    <div className={`profile-field${wide ? " profile-field-wide" : ""}`}>
      <span className="profile-label">{label}</span>
      <span className="profile-value">{children || "-"}</span>
    </div>
  );
}

function AdminComplaintDetail() {
  const portal = usePortalPage("admin");
  const { id } = useParams();
  const navigate = useNavigate();

  const [complaint, setComplaint] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [department, setDepartment] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [building, setBuilding] = useState("");
  const [room, setRoom] = useState("");
  const [crews, setCrews] = useState([]);
  const [crewId, setCrewId] = useState("");

  useEffect(() => {
    if (!portal.ready) return;

    Promise.all([
      apiFetch(`/admin/complaints/${id}`),
      apiFetch("/admin/departments"),
    ])
      .then(([detail, list]) => {
        setComplaint(detail.complaint);
        setBuilding(detail.complaint.building || "");
        setRoom(detail.complaint.room_number || "");
        setDepartments(list.departments.map((item) => item.name));
      })
      .catch((err) => setError(err.message));
  }, [portal.ready, id]);

  if (portal.gate) return portal.gate;

  const inInbox =
    complaint &&
    complaint.assigned_department === "General Administration" &&
    complaint.status === "pending";

  async function chooseDepartment(name) {
    setDepartment(name);
    setCrewId("");
    setCrews([]);

    if (!name) return;

    try {
      const result = await apiFetch(
        `/admin/crews?department=${encodeURIComponent(name)}`
      );
      setCrews(result.crews);
    } catch {
      setCrews([]);
    }
  }

  async function assign() {
    setMessage("");

    if (!department) {
      setMessage("Please choose a department first.");
      return;
    }

    setWorking(true);
    try {
      await apiFetch(`/admin/complaints/${id}/assign`, {
        method: "POST",
        body: {
          department,
          building: building.trim() || null,
          room_number: room.trim() || null,
          crew_id: crewId || null,
        },
      });
      navigate("/admin");
    } catch (err) {
      setMessage(err.message);
      setWorking(false);
    }
  }

  async function dismiss() {
    if (!window.confirm("Dismiss this complaint? It will be marked as rejected.")) {
      return;
    }

    setWorking(true);
    try {
      await apiFetch(`/admin/complaints/${id}/dismiss`, { method: "POST" });
      navigate("/admin");
    } catch (err) {
      setMessage(err.message);
      setWorking(false);
    }
  }

  const submitter = complaint?.submitted_by;

  return (
    <PortalLayout
      variant="admin"
      profile={portal.profile}
      title="Complaint details"
      onLogout={portal.logout}
    >
      <section className="portal-card">
        <div className="portal-card-header">
          <button
            type="button"
            className="profile-edit-button"
            onClick={() => navigate(-1)}
          >
            ← Back
          </button>
        </div>

        {error && <p className="profile-message profile-message-error">{error}</p>}
        {!complaint && !error && <p className="portal-muted">Loading...</p>}

        {complaint && (
          <>
            <div className="profile-grid">
              <Field label="Title" wide>
                {complaint.title}
              </Field>
              <Field label="Description" wide>
                <span className="portal-pre">{complaint.description}</span>
              </Field>
              <Field label="Status">
                <span className="portal-capitalize">
                  {statusLabel(complaint.status)}
                </span>
              </Field>
              <Field label="Priority">
                <span className="portal-capitalize">{complaint.priority}</span>
              </Field>
              <Field label="Category">{complaint.category}</Field>
              <Field label="Department">{complaint.assigned_department}</Field>
              <Field label="Location">{formatLocation(complaint)}</Field>
              <Field label="Submitted by">
                {submitter
                  ? `${submitter.full_name} (${submitter.identifier}), ${submitter.role}`
                  : "-"}
              </Field>
              <Field label="Submitted on">
                {formatDate(complaint.created_at)}
              </Field>
              <Field label="E-tokens spent">
                {String(complaint.tokens_spent ?? 0)}
              </Field>
              <Field label="Accepted by">{complaint.accepted_by_name}</Field>
              <Field label="Accepted on">
                {complaint.accepted_at ? formatDate(complaint.accepted_at) : ""}
              </Field>
              <Field label="Resolved by">{complaint.resolved_by_name}</Field>
              <Field label="Resolved on">
                {complaint.resolved_at ? formatDate(complaint.resolved_at) : ""}
              </Field>
              <Field label="Resolution note" wide>
                {complaint.resolution_note}
              </Field>
            </div>

            {inInbox && (
              <div className="portal-inbox-actions">
                <h3 className="portal-subtitle">Handle this complaint</h3>

                <div className="profile-grid">
                  <div className="profile-field">
                    <label className="profile-label" htmlFor="inboxBuilding">
                      Building
                    </label>
                    <input
                      id="inboxBuilding"
                      className="profile-input"
                      value={building}
                      onChange={(e) => setBuilding(e.target.value)}
                      placeholder="Example: Building 2"
                      maxLength={100}
                    />
                  </div>

                  <div className="profile-field">
                    <label className="profile-label" htmlFor="inboxRoom">
                      Room number
                    </label>
                    <input
                      id="inboxRoom"
                      className="profile-input"
                      inputMode="numeric"
                      value={room}
                      onChange={(e) => setRoom(e.target.value.replace(/\D/g, ""))}
                      placeholder="Example: 205"
                      maxLength={6}
                    />
                  </div>

                  <div className="profile-field">
                    <label className="profile-label" htmlFor="inboxDepartment">
                      Department
                    </label>
                    <select
                      id="inboxDepartment"
                      className="profile-input"
                      value={department}
                      onChange={(e) => chooseDepartment(e.target.value)}
                    >
                      <option value="">Choose a department</option>
                      {departments.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {department && (
                    <div className="profile-field">
                      <label className="profile-label" htmlFor="inboxCrew">
                        Assign to
                      </label>
                      <select
                        id="inboxCrew"
                        className="profile-input"
                        value={crewId}
                        onChange={(e) => setCrewId(e.target.value)}
                      >
                        <option value="">Any crew in this department</option>
                        {crews.map((crew) => (
                          <option key={crew.id} value={crew.id}>
                            {crew.full_name} ({crew.identifier})
                            {crew.building ? ` · ${crew.building}` : ""}
                          </option>
                        ))}
                      </select>
                      {crews.length === 0 && (
                        <span className="portal-muted">
                          No crew is free right now, so the task will be open
                          to all crews of this department.
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="portal-actions-row portal-actions-gap">
                  <button
                    type="button"
                    className="dashboard-primary-button portal-small-button"
                    onClick={assign}
                    disabled={working}
                  >
                    Assign
                  </button>

                  <button
                    type="button"
                    className="portal-danger-button"
                    onClick={dismiss}
                    disabled={working}
                  >
                    Dismiss
                  </button>
                </div>

                {message && (
                  <p className="profile-message profile-message-error">
                    {message}
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </section>
    </PortalLayout>
  );
}

export default AdminComplaintDetail;