import { createContext, useContext } from "react";
import type { Session } from "../api";

export interface AuthState {
  session: Session | null;
  login: (username: string, password: string) => Promise<Session>;
  logout: () => void;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth, AuthProvider içinde kullanılmalı");
  return ctx;
}
