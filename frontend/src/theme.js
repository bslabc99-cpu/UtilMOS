const KEY = "utilmos_theme";

function systemTheme() {
  return window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function currentTheme() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // Ignore storage problems.
  }
  return systemTheme();
}

export function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

export function setTheme(theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Ignore storage problems.
  }
  applyTheme(theme);
}

export function initTheme() {
  applyTheme(currentTheme());

  if (window.matchMedia) {
    window
      .matchMedia("(prefers-color-scheme: dark)")
      .addEventListener("change", () => {
        // Follow the phone only if the user never chose a theme.
        if (!localStorage.getItem(KEY)) applyTheme(systemTheme());
      });
  }
}