import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "./supabaseClient";
import DashboardLayout from "./DashboardLayout";
import EmailChange from "./EmailChange";
import { updateStoredProfile } from "./portal";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}
function getFloorLabel(roomNumber) {
  const room = (roomNumber || "").trim();
  if (!/^[1-9]\d*$/.test(room)) return "-";

  const n = Number(room[0]);
  const suffix = n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th";
  return `${n}${suffix} Floor`;
}

function Profile() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [greeting] = useState(getGreeting);
  const [fullName, setFullName] = useState("");
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
    const [building, setBuilding] = useState("");
  const [roomNumber, setRoomNumber] = useState("");
  const [saveMessage, setSaveMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    let active = true;

    async function loadProfilePage() {
      try {
        const savedSession =
          JSON.parse(localStorage.getItem("utilmos_session") || "null") ||
          JSON.parse(sessionStorage.getItem("utilmos_session") || "null");

        if (
          !savedSession?.access_token ||
          !savedSession?.refresh_token ||
          !savedSession?.profile
        ) {
          navigate("/", { replace: true });
          return;
        }

        const { data: authData, error: authError } =
          await supabase.auth.setSession({
            access_token: savedSession.access_token,
            refresh_token: savedSession.refresh_token,
          });

        if (authError || !authData.session) {
          throw new Error("Your session has expired. Please sign in again.");
        }

        if (!active) return;
        setProfile(savedSession.profile);
        setFullName(savedSession.profile.full_name || "");
                setBuilding(savedSession.profile.building || "");
        setRoomNumber(savedSession.profile.room_number || "");
      } catch (err) {
        console.error("Profile error:", err);
        if (active) setError(err.message || "Unable to load profile.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfilePage();
    return () => {
      active = false;
    };
  }, [navigate]);

  async function handleLogout() {
    await supabase.auth.signOut();
    localStorage.removeItem("utilmos_session");
    sessionStorage.removeItem("utilmos_session");
    navigate("/", { replace: true });
  }

    function startEditing() {
    setSaveMessage({ type: "", text: "" });
    setFullName(profile?.full_name || "");
    setBuilding(profile?.building || "");
    setRoomNumber(profile?.room_number || "");
    setIsEditing(true);
  }

  function cancelEditing() {
    setSaveMessage({ type: "", text: "" });
    setFullName(profile?.full_name || "");
    setBuilding(profile?.building || "");
    setRoomNumber(profile?.room_number || "");
    setIsEditing(false);
  }
     async function handleSave() {
    setSaveMessage({ type: "", text: "" });

    const isFacultyUser = profile?.role === "faculty";
    const newName = fullName.trim();
    const newBuilding = building.trim();
    const newRoom = roomNumber.trim();

    if (newName.length < 2) {
      setSaveMessage({
        type: "error",
        text: "Please enter your full name (at least 2 characters).",
      });
      return;
    }

    if (isFacultyUser) {
      if (!newBuilding) {
        setSaveMessage({ type: "error", text: "Building is required." });
        return;
      }

      if (!/^[1-9]\d*$/.test(newRoom)) {
        setSaveMessage({
          type: "error",
          text: "Please enter a valid numeric room number.",
        });
        return;
      }
    }

    const nothingChanged =
      newName === (profile?.full_name || "") &&
      (!isFacultyUser ||
        (newBuilding === (profile?.building || "") &&
          newRoom === (profile?.room_number || "")));

    if (nothingChanged) {
      setSaveMessage({ type: "error", text: "You haven't changed anything." });
      return;
    }

    // Students send only the name. Faculty also send building and room.
    const payload = { full_name: newName };
    if (isFacultyUser) {
      payload.building = newBuilding;
      payload.room_number = newRoom;
    }

    setSaving(true);

    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const apiBaseUrl = (
        import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
      ).replace(/\/$/, "");

      const response = await fetch(`${apiBaseUrl}/profile`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(payload),
      });

      let result = null;
      try {
        result = await response.json();
      } catch {
        result = null;
      }

      if (!response.ok) {
        throw new Error(
          typeof result?.detail === "string"
            ? result.detail
            : "Unable to update your profile. Please try again."
        );
      }

      // Use the profile the backend returned (it includes the calculated floor).
      const storage = localStorage.getItem("utilmos_session")
        ? localStorage
        : sessionStorage;
      const stored = JSON.parse(storage.getItem("utilmos_session") || "null");
      const updatedProfile = {
        ...(stored?.profile || profile),
        ...(result?.profile || {}),
      };

      if (stored) {
        storage.setItem(
          "utilmos_session",
          JSON.stringify({ ...stored, profile: updatedProfile })
        );
      }

      setProfile(updatedProfile);
      setFullName(updatedProfile.full_name || "");
      setBuilding(updatedProfile.building || "");
      setRoomNumber(updatedProfile.room_number || "");
      setSaveMessage({ type: "success", text: "Profile updated successfully." });
      setIsEditing(false);
    } catch (err) {
      setSaveMessage({
        type: "error",
        text: err.message || "Something went wrong. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }
    function handleEmailChanged(newEmail) {
    setProfile(updateStoredProfile({ email: newEmail }));
  }

  if (loading) {
    return (
      <main className="dashboard-loading">
        <div className="dashboard-loading-card">
          <div className="loading-spinner" />
          <p>Loading your profile...</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="dashboard-loading">
        <div className="dashboard-loading-card">
          <h2>Unable to load profile</h2>
          <p>{error}</p>
          <button className="dashboard-primary-button" onClick={handleLogout}>
            Return to sign in
          </button>
        </div>
      </main>
    );
  }

  const isFaculty = profile?.role === "faculty";

  return (
    <DashboardLayout
      profile={profile}
      greeting={greeting}
      title="My Profile"
      onLogout={handleLogout}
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
            <label className="profile-label" htmlFor="profileFullName">
              Full Name
            </label>
            {isEditing ? (
              <input
                id="profileFullName"
                className="profile-input"
                type="text"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                maxLength={100}
              />
            ) : (
              <span className="profile-value">{profile?.full_name || "-"}</span>
            )}
          </div>

          <div className="profile-field">
            <span className="profile-label">
              {isFaculty ? "Faculty Code" : "Student ID"}
            </span>
            <span className="profile-value">{profile?.identifier || "-"}</span>
          </div>

          <EmailChange email={profile?.email} onChanged={handleEmailChanged} />

          <div className="profile-field">
            <span className="profile-label">Account Type</span>
            <span className="profile-value profile-capitalize">
              {profile?.role || "-"}
            </span>
          </div>

                    {isFaculty && (
            <>
              <div className="profile-field">
                <label className="profile-label" htmlFor="profileBuilding">
                  Building
                </label>
                {isEditing ? (
                  <input
                    id="profileBuilding"
                    className="profile-input"
                    type="text"
                    value={building}
                    onChange={(event) => setBuilding(event.target.value)}
                    maxLength={100}
                  />
                ) : (
                  <span className="profile-value">
                    {profile?.building || "-"}
                  </span>
                )}
              </div>

              <div className="profile-field">
                <label className="profile-label" htmlFor="profileRoom">
                  Room Number
                </label>
                {isEditing ? (
                  <input
                    id="profileRoom"
                    className="profile-input"
                    type="text"
                    inputMode="numeric"
                    value={roomNumber}
                    onChange={(event) =>
                      setRoomNumber(event.target.value.replace(/\D/g, ""))
                    }
                    maxLength={6}
                  />
                ) : (
                  <span className="profile-value">
                    {profile?.room_number || "-"}
                  </span>
                )}
              </div>

              <div className="profile-field">
                <span className="profile-label">Floor</span>
                <span className="profile-value">
                  {isEditing
                    ? getFloorLabel(roomNumber)
                    : profile?.floor || "-"}
                </span>
              </div>
            </>
          )}
              </div>

                {isEditing && (
          <div className="profile-actions">
            <button
              type="button"
              className="dashboard-primary-button profile-save-button"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        )}

        {saveMessage.text && (
          <p
            role="status"
            className={`profile-message profile-message-${saveMessage.type}`}
          >
            {saveMessage.text}
          </p>
        )}
      </section>
    </DashboardLayout>
  );
}

export default Profile;