import { useState } from "react";
import PortalLayout from "./PortalLayout";
import { usePortalPage, apiFetch, updateStoredProfile } from "./portal";
import EmailChange, { isInternalEmail } from "./EmailChange";

function floorNumber(floor) {
  const match = (floor || "").match(/^\d+/);
  return match ? match[0] : "";
}

function CrewProfile() {
  const portal = usePortalPage("maintenance");
  const [isEditing, setIsEditing] = useState(false);
  const [building, setBuilding] = useState("");
  const [floor, setFloor] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  if (portal.gate) return portal.gate;

  const profile = portal.profile;

  function startEditing() {
    setMessage({ type: "", text: "" });
    setBuilding(profile.building || "");
    setFloor(floorNumber(profile.floor));
    setIsEditing(true);
  }

  function cancelEditing() {
    setMessage({ type: "", text: "" });
    setIsEditing(false);
  }

  async function save() {
    setMessage({ type: "", text: "" });

    const newBuilding = building.trim();
    const newFloor = floor.trim();

    if (!newBuilding) {
      setMessage({ type: "error", text: "Building is required." });
      return;
    }

    if (newFloor && !/^[1-9]\d?$/.test(newFloor)) {
      setMessage({ type: "error", text: "Please enter a valid floor number." });
      return;
    }

    if (
      newBuilding === (profile.building || "") &&
      newFloor === floorNumber(profile.floor)
    ) {
      setMessage({ type: "error", text: "You haven't changed anything." });
      return;
    }

    setSaving(true);
    try {
      const result = await apiFetch("/crew/profile", {
        method: "PATCH",
        body: { building: newBuilding, floor: newFloor },
      });

      const updated = updateStoredProfile({
        building: result.crew.building,
        floor: result.crew.floor,
      });

      portal.setProfile(updated);
      setMessage({ type: "success", text: "Profile updated successfully." });
      setIsEditing(false);
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <PortalLayout
      variant="crew"
      profile={profile}
      title="My Profile"
      onLogout={portal.logout}
    >
      <section className="profile-card">
        <div className="profile-card-header">
          <h2 className="profile-title">Your UtilMOS account information.</h2>

          {isEditing ? (
            <button
              type="button"
              className="profile-edit-button"
              onClick={cancelEditing}
              disabled={saving}
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              className="profile-edit-button"
              onClick={startEditing}
            >
              ✎ Edit
            </button>
          )}
        </div>

        <div className="profile-grid">
          <div className="profile-field">
            <span className="profile-label">Full Name</span>
            <span className="profile-value">{profile.full_name || "-"}</span>
          </div>
          <EmailChange
            email={isInternalEmail(profile.email) ? "" : profile.email}
            onChanged={(newEmail) =>
              portal.setProfile(updateStoredProfile({ email: newEmail }))
            }
          />

          <div className="profile-field">
            <span className="profile-label">Account Type</span>
            <span className="profile-value">Crew</span>
          </div>
                    <div className="profile-field">
            <span className="profile-label">Department</span>
            <span className="profile-value">{profile.department || "-"}</span>
          </div>

          <div className="profile-field">
            <label className="profile-label" htmlFor="crewProfileBuilding">
              Building
            </label>
            {isEditing ? (
              <input
                id="crewProfileBuilding"
                className="profile-input"
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                maxLength={100}
              />
            ) : (
              <span className="profile-value">{profile.building || "-"}</span>
            )}
          </div>

          <div className="profile-field">
            <label className="profile-label" htmlFor="crewProfileFloor">
              Floor
            </label>
            {isEditing ? (
              <input
                id="crewProfileFloor"
                className="profile-input"
                inputMode="numeric"
                placeholder="Example: 3"
                value={floor}
                onChange={(e) => setFloor(e.target.value.replace(/\D/g, ""))}
                maxLength={2}
              />
            ) : (
              <span className="profile-value">{profile.floor || "-"}</span>
            )}
          </div>
        </div>

        {isEditing && (
          <div className="profile-actions">
            <button
              type="button"
              className="dashboard-primary-button profile-save-button"
              onClick={save}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        )}

        {message.text && (
          <p className={`profile-message profile-message-${message.type}`}>
            {message.text}
          </p>
        )}
      </section>
    </PortalLayout>
  );
}

export default CrewProfile;