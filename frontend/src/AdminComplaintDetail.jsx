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

  useEffect(() => {
    if (!portal.ready) return;

    Promise.all([
      apiFetch(`/admin/complaints/${id}`),
      apiFetch("/admin/departments"),
    ])
      .then(([detail, list]) => {
        setComplaint(detail.complaint);
        setDepartments(list.departments.map((item) => item.name));
      })
      .catch((err) => setError(err.message));
  }, [portal.ready, id]);

  if (portal.gate) return portal.gate;

  const inInbox =
    complaint &&
    complaint.assigned_department === "General Administration" &&
    complaint.status === "pending";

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
        body: { department },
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

                <div className="portal-actions-row">
                  <select
                    className="profile-input portal-select"
                    value={department}
                    onChange={(event) => setDepartment(event.target.value)}
                  >
                    <option value="">Choose a department</option>
                    {departments.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>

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