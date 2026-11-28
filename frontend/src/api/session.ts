// Oturum: girişte gelen anahtar tarayıcıda saklanır, her API isteğine eklenir.

import type { Session } from "./types";

const KEY = "kopru-session";
export const LOGOUT_EVENT = "kopru:logout";

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session | null) {
  try {
    if (session) localStorage.setItem(KEY, JSON.stringify(session));
    else localStorage.removeItem(KEY);
  } catch {
    // Depolama kapalıysa oturum sadece bu sekmede yaşar
  }
}

/** Oturum süresi dolduysa (401) uygulamaya haber verir. */
export function signalLogout() {
  saveSession(null);
  window.dispatchEvent(new Event(LOGOUT_EVENT));
}
