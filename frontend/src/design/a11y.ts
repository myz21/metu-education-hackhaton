// Erişilebilirlik tercihleri: büyük yazı ve yüksek kontrast. <html> üzerine yazılır.

export type A11yPref = "large-text" | "high-contrast";
const KEY = "kopru-a11y";

export function loadA11yPrefs(): A11yPref[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as A11yPref[];
  } catch {
    return [];
  }
}

export function saveA11yPrefs(prefs: A11yPref[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Tarayıcı depolamaya izin vermiyorsa tercih sadece bu oturumda kalır
  }
}

export function applyA11yPrefs(prefs: A11yPref[] = loadA11yPrefs()) {
  const root = document.documentElement;
  root.dataset.text = prefs.includes("large-text") ? "large" : "";
  root.dataset.contrast = prefs.includes("high-contrast") ? "high" : "";
}
