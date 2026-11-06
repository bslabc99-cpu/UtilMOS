import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PortalLayout from "./PortalLayout";
import { usePortalPage, apiFetch } from "./portal";

function AdminDepartments() {
  const portal = usePortalPage("admin");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!portal.ready) return;
    apiFetch("/admin/departments")
      .then(setData)
      .catch((err) => setError(err.message));
  }, [portal.ready]);

  if (portal.gate) return portal.gate;

  const inboxLink = `/admin/complaints?department=${encodeURIComponent(
    "General Administration"
  )}`;

  return (
    <PortalLayout
      variant="admin"
      profile={portal.profile}
      title="Departments"
      onLogout={portal.logout}
    >
      {error && <p className="profile-message profile-message-error">{error}</p>}
      {!data && !error && <p className="portal-muted">Loading departments...</p>}

      {data && (
        <>
          <section className="portal-card">
            <div className="portal-card-header">
              <h2 className="profile-title">Admin inbox</h2>
              <span className="recent-count">{data.inbox_count} waiting</span>
            </div>
            <p className="portal-muted">
              Complaints the system could not assign to a department. Assign
              each one to a department or dismiss it.
            </p>
            <Link to={inboxLink} className="dashboard-primary-button portal-link-button">
              Open admin inbox
            </Link>
          </section>

          <section className="portal-card">
            <h2 className="profile-title portal-title-gap">All departments</h2>

            <div className="department-grid">
              {data.departments.map((department) => (
                <Link
                  key={department.name}
                  className="department-card"
                  to={`/admin/complaints?department=${encodeURIComponent(
                    department.name
                  )}`}
                >
                  <strong>{department.name}</strong>
                  <span className="department-total">
                    {department.total} complaint{department.total === 1 ? "" : "s"}
                  </span>
                  <div className="department-chips">
                    <span className="status-badge status-pending">
                      {department.pending} pending
                    </span>
                    <span className="status-badge status-in_progress">
                      {department.in_progress} in progress
                    </span>
                    <span className="status-badge status-resolved">
                      {department.resolved} resolved
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
    </PortalLayout>
  );
}

export default AdminDepartments;