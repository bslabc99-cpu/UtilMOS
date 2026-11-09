import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey
);
const SESSION_KEY = "utilmos_session";
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

// Keep the saved tokens fresh, so an old refresh token is never reused.
supabase.auth.onAuthStateChange((event, session) => {
  if (event !== "TOKEN_REFRESHED" || !session) return;

  for (const storage of [localStorage, sessionStorage]) {
    try {
      const stored = JSON.parse(storage.getItem(SESSION_KEY) || "null");
      if (stored) {
        storage.setItem(
          SESSION_KEY,
          JSON.stringify({
            ...stored,
            access_token: session.access_token,
            refresh_token: session.refresh_token,
          })
        );
      }
    } catch {
      // Ignore storage problems.
    }
  }
});

// Sign the user out 24 hours after login.
function enforceSessionLimit() {
  for (const storage of [localStorage, sessionStorage]) {
    try {
      const stored = JSON.parse(storage.getItem(SESSION_KEY) || "null");
      if (stored?.login_at && Date.now() - stored.login_at > MAX_AGE_MS) {
        storage.removeItem(SESSION_KEY);
        supabase.auth.signOut({ scope: "local" });
        window.location.replace("/");
      }
    } catch {
      // Ignore storage problems.
    }
  }
}

enforceSessionLimit();
setInterval(enforceSessionLimit, 5 * 60 * 1000);