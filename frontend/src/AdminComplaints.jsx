import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PortalLayout from "./PortalLayout";
import { usePortalPage, apiFetch, statusLabel } from "./portal";

function AdminComplaints() {
  const portal = usePortalPage("admin");
  const [params] = useSearchParams();
  const department = params.get("department") || "";
  const isInbox = department === "General Administration";

  const [complaints, setComplaints] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!portal.ready || !department) return;
    apiFetch(`/admin/complaints?department=${encodeURIComponent(department)}`)
      .then((result) => setComplaints(result.complaints))
      .catch((err) => setError(err.message));
  }, [portal.ready, department]);

  if (portal.gate) return portal.gate;

  return (
    <PortalLayout
      variant="admin"
      profile={portal.profile}
      title={isInbox ? "Admin inbox" : department || "Complaints"}
      onLogout={portal.logout}
    >
      <section className="portal-card">
        <div className="portal-card-header">
          <Link to="/admin" className="profile-edit-button">
            ← Departments
          </Link>
          {complaints && (
            <span className="recent-count">{complaints.length} complaints</span>
          )}
        </div>

        {error && <p className="profile-message profile-message-error">{error}</p>}
        {!complaints && !error && <p className="portal-muted">Loading...</p>}

        {complaints && complaints.length === 0 && (
          <div className="empty-complaints">
            <div className="empty-complaints-icon">▤</div>
            <strong>No complaints here</strong>
            <p>{isInbox ? "The inbox is empty." : "Nothing in this department yet."}</p>
          </div>
        )}

        {complaints && complaints.length > 0 && (
          <div className="complaint-list">
            {complaints.map((complaint) => (
              <Link
                key={complaint.id}
                to={`/admin/complaint/${complaint.id}`}
                className="complaint-list-item portal-row-link"
              >
                <div className="complaint-list-symbol">▤</div>

                <div className="complaint-list-details">
                  <strong>{complaint.title}</strong>
                </div>

                {complaint.priority === "emergency" && (
                  <span className="priority-badge priority-emergency">
                    emergency
                  </span>
                )}

                <span className={`status-badge status-${complaint.status}`}>
                  {statusLabel(complaint.status)}
                </span>

                <span className="portal-crew-name">
                  {complaint.resolved_by_name || "—"}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </PortalLayout>
  );
}

export default AdminComplaints;