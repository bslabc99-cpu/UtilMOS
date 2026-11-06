import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "./supabaseClient";

const KEY = "utilmos_session";

function readSession() {
  try {
    return (
      JSON.parse(localStorage.getItem(KEY) || "null") ||
      JSON.parse(sessionStorage.getItem(KEY) || "null")
    );
  } catch {
    return null;
  }
}

// Saves changed profile fields into the stored session (where it already lives).
export function updateStoredProfile(patch) {
  const storage = localStorage.getItem(KEY) ? localStorage : sessionStorage;
  const stored = JSON.parse(storage.getItem(KEY) || "null");
  if (!stored) return patch;
  const merged = { ...stored.profile, ...patch };
  storage.setItem(KEY, JSON.stringify({ ...stored, profile: merged }));
  return merged;
}

export async function apiFetch(path, options = {}) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  const base = (
    import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
  ).replace(/\/$/, "");

  const response = await fetch(`${base}${path}`, {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  let result = null;
  try {
    result = await response.json();
  } catch {
    result = null;
  }

  if (!response.ok) {
    const error = new Error(
      typeof result?.detail === "string"
        ? result.detail
        : "Something went wrong. Please try again."
    );
    error.status = response.status;
    throw error;
  }

  return result;
}

export function formatDate(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatLocation(item) {
  const parts = [
    item.building,
    item.floor,
    item.room_number ? `Room ${item.room_number}` : null,
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : "Location not specified";
}

export function statusLabel(status) {
  return (status || "").replace("_", " ");
}

// Checks the saved session and role. Use it at the top of every admin/crew page.
export function usePortalPage(requiredRole) {
  const navigate = useNavigate();
  const loginPath = requiredRole === "admin" ? "/admin/login" : "/";

  const [profile, setProfile] = useState(null);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function check() {
      try {
        const saved = readSession();

        if (
          !saved?.access_token ||
          !saved?.refresh_token ||
          !saved?.profile ||
          saved.profile.role !== requiredRole
        ) {
          navigate(loginPath, { replace: true });
          return;
        }

        const { data, error: authError } = await supabase.auth.setSession({
          access_token: saved.access_token,
          refresh_token: saved.refresh_token,
        });

        if (authError || !data.session) {
          throw new Error("Your session has expired. Please sign in again.");
        }

        if (!active) return;
        setProfile(saved.profile);
        setReady(true);
      } catch (err) {
        if (active) setError(err.message || "Unable to load this page.");
      } finally {
        if (active) setLoading(false);
      }
    }

    check();
    return () => {
      active = false;
    };
  }, [navigate, loginPath, requiredRole]);

  async function logout() {
    await supabase.auth.signOut();
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
    navigate(loginPath, { replace: true });
  }

  let gate = null;

  if (loading) {
    gate = (
      <main className="dashboard-loading">
        <div className="dashboard-loading-card">
          <div className="loading-spinner" />
          <p>Loading...</p>
        </div>
      </main>
    );
  } else if (error) {
    gate = (
      <main className="dashboard-loading">
        <div className="dashboard-loading-card">
          <h2>Unable to load this page</h2>
          <p>{error}</p>
          <button className="dashboard-primary-button" onClick={logout}>
            Return to sign in
          </button>
        </div>
      </main>
    );
  }

  return { profile, setProfile, ready, gate, logout };
}