import { useCallback, useEffect, useState } from "react";
import PortalLayout from "./PortalLayout";
import { usePortalPage, apiFetch } from "./portal";

const FILTERS = [
  ["all", "All"],
  ["student", "Students"],
  ["faculty", "Faculty"],
  ["maintenance", "Crews"],
];

const emptyForm = {
  crew_id: "",
  full_name: "",
  password: "",
  department: "",
  building: "",
};

function typeLabel(role) {
  if (role === "maintenance") return "Crew";
  return role.charAt(0).toUpperCase() + role.slice(1);
}

function details(user) {
  if (user.role === "faculty") {
    return (
      [user.building, user.room_number ? `Room ${user.room_number}` : null]
        .filter(Boolean)
        .join(", ") || "-"
    );
  }
  if (user.role === "maintenance") {
    return `${user.department || "-"} · ${user.building || "-"} · ${
      user.crew_status || "-"
    }`;
  }
  return "-";
}

function AdminUsers() {
  const portal = usePortalPage("admin");

  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  const load = useCallback(async () => {
    try {
      const result = await apiFetch("/admin/users");
      setUsers(result.users);
      setDepartments(result.departments);
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (portal.ready) load();
  }, [portal.ready, load]);

  if (portal.gate) return portal.gate;

  function setField(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function createCrew(event) {
    event.preventDefault();
    setMessage({ type: "", text: "" });

    if (
      !form.crew_id.trim() ||
      !form.full_name.trim() ||
      !form.department ||
      !form.building.trim()
    ) {
      setMessage({ type: "error", text: "Please fill in every field." });
      return;
    }

    if (form.password.length < 8) {
      setMessage({
        type: "error",
        text: "The password must contain at least 8 characters.",
      });
      return;
    }

    setCreating(true);
    try {
      await apiFetch("/admin/crews", { method: "POST", body: form });
      setMessage({ type: "success", text: "Crew account created." });
      setForm(emptyForm);
      setShowForm(false);
      await load();
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setCreating(false);
    }
  }

  async function deleteUser(user) {
    const warning =
      user.role === "maintenance"
        ? `Delete crew account ${user.identifier}?\n\nIf this crew member has a job in progress, it goes back to the queue.`
        : `Delete ${user.full_name} (${user.identifier})?\n\nThis also permanently deletes all of their complaints. This cannot be undone.`;

    if (!window.confirm(warning)) return;

    setMessage({ type: "", text: "" });
    try {
      await apiFetch(`/admin/users/${user.id}`, { method: "DELETE" });
      setMessage({ type: "success", text: "Account deleted." });
      await load();
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    }
  }
  async function resetCrewPassword(user) {
    const password = window.prompt(
      `Enter a new password for ${user.identifier} (at least 8 characters):`
    );

    if (password === null) return;

    if (password.length < 8) {
      window.alert("The password must contain at least 8 characters.");
      return;
    }

    try {
      await apiFetch(`/admin/users/${user.id}/password`, {
        method: "POST",
        body: { password },
      });
      window.alert(
        `Password updated for ${user.identifier}. Share it with the crew member privately.`
      );
    } catch (err) {
      window.alert(err.message);
    }
  }
  const query = search.trim().toLowerCase();
  const shown = users.filter(
    (user) =>
      (filter === "all" || user.role === filter) &&
      (!query ||
        user.full_name.toLowerCase().includes(query) ||
        user.identifier.toLowerCase().includes(query))
  );

  return (
    <PortalLayout
      variant="admin"
      profile={portal.profile}
      title="Users"
      onLogout={portal.logout}
    >
      <section className="portal-card">
        <div className="portal-card-header">
          <h2 className="profile-title">Crew accounts</h2>
          <button
            type="button"
            className="profile-edit-button"
            onClick={() => setShowForm(!showForm)}
          >
            {showForm ? "Cancel" : "+ Create crew account"}
          </button>
        </div>

        {!showForm && (
          <p className="portal-muted">
            Crew members sign in with their crew ID and password. They have no
            email address.
          </p>
        )}

        {showForm && (
          <form onSubmit={createCrew}>
            <div className="profile-grid">
              <div className="profile-field">
                <label className="profile-label" htmlFor="crewId">
                  Crew ID
                </label>
                <input
                  id="crewId"
                  className="profile-input"
                  value={form.crew_id}
                  onChange={(e) => setField("crew_id", e.target.value)}
                  maxLength={20}
                  autoComplete="off"
                />
              </div>

              <div className="profile-field">
                <label className="profile-label" htmlFor="crewName">
                  Full name
                </label>
                <input
                  id="crewName"
                  className="profile-input"
                  value={form.full_name}
                  onChange={(e) => setField("full_name", e.target.value)}
                  maxLength={100}
                />
              </div>

              <div className="profile-field">
                <label className="profile-label" htmlFor="crewDepartment">
                  Department
                </label>
                <select
                  id="crewDepartment"
                  className="profile-input"
                  value={form.department}
                  onChange={(e) => setField("department", e.target.value)}
                >
                  <option value="">Choose a department</option>
                  {departments.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="profile-field">
                <label className="profile-label" htmlFor="crewBuilding">
                  Building
                </label>
                <input
                  id="crewBuilding"
                  className="profile-input"
                  value={form.building}
                  onChange={(e) => setField("building", e.target.value)}
                  placeholder="Example: Building 2"
                  maxLength={100}
                />
              </div>

              <div className="profile-field profile-field-wide">
                <label className="profile-label" htmlFor="crewPassword">
                  Password
                </label>
                <input
                  id="crewPassword"
                  className="profile-input"
                  type="password"
                  value={form.password}
                  onChange={(e) => setField("password", e.target.value)}
                  autoComplete="new-password"
                />
              </div>
            </div>

            <div className="profile-actions">
              <button
                type="submit"
                className="dashboard-primary-button profile-save-button"
                disabled={creating}
              >
                {creating ? "Creating..." : "Create account"}
              </button>
            </div>
          </form>
        )}

        {message.text && (
          <p className={`profile-message profile-message-${message.type}`}>
            {message.text}
          </p>
        )}
      </section>

      <section className="portal-card">
        <div className="portal-card-header">
          <h2 className="profile-title">All accounts</h2>
          <span className="recent-count">{shown.length} shown</span>
        </div>

        <div className="portal-tabs">
          {FILTERS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`portal-tab${filter === value ? " active" : ""}`}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <input
          className="profile-input portal-search"
          placeholder="Search by name or ID"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {!loaded && <p className="portal-muted">Loading...</p>}

        {loaded && shown.length === 0 && (
          <div className="empty-complaints">
            <div className="empty-complaints-icon">♙</div>
            <strong>No accounts found</strong>
          </div>
        )}

        {shown.length > 0 && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>ID</th>
                  <th>Type</th>
                  <th>Details</th>
                  <th>Email</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((user) => (
                  <tr key={user.id}>
                    <td>{user.full_name}</td>
                    <td>{user.identifier}</td>
                    <td>{typeLabel(user.role)}</td>
                    <td>{details(user)}</td>
                    <td>{user.email || "-"}</td>
                    <td>
                      <div className="admin-actions">
                        {user.role === "maintenance" && !user.email && (
                          <button
                            type="button"
                            className="profile-edit-button"
                            onClick={() => resetCrewPassword(user)}
                          >
                            Reset password
                          </button>
                        )}
                        <button
                          type="button"
                          className="portal-danger-button"
                          onClick={() => deleteUser(user)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </PortalLayout>
  );
}

export default AdminUsers;