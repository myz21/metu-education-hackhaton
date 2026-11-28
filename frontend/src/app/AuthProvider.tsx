import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Navigate, useLocation, useParams } from "react-router-dom";
import { api, type Session } from "../api";
import { LOGOUT_EVENT, loadSession, saveSession } from "../api/session";
import { AuthContext, useAuth } from "./auth-context";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession);
  const queryClient = useQueryClient();

  const logout = useCallback(() => {
    saveSession(null);
    setSession(null);
    queryClient.clear(); // bir sonraki kullanıcı öncekinin verisini görmesin
  }, [queryClient]);

  const login = useCallback(async (username: string, password: string) => {
    const s = await api.login(username, password);
    saveSession(s);
    queryClient.clear();
    setSession(s);
    return s;
  }, [queryClient]);

  // Oturum süresi dolarsa (401) giriş ekranına dön
  useEffect(() => {
    const onLogout = () => setSession(null);
    window.addEventListener(LOGOUT_EVENT, onLogout);
    return () => window.removeEventListener(LOGOUT_EVENT, onLogout);
  }, []);

  const value = useMemo(() => ({ session, login, logout }), [session, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Öğretmen sayfaları: giriş yoksa girişe, öğrenciyse kendi sayfasına. */
export function RequireTeacher({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const location = useLocation();
  if (!session) return <Navigate to="/" replace state={{ from: location.pathname }} />;
  if (session.role !== "teacher") return <Navigate to={`/student/${session.studentId}`} replace />;
  return children;
}

/** Öğrenci sayfaları: sadece kendi adresi. Başka öğrencinin adresine girerse kendi sayfasına döner. */
export function RequireStudent({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const { studentId } = useParams();
  if (!session) return <Navigate to="/" replace />;
  if (session.role !== "student") return <Navigate to="/teacher" replace />;
  if (studentId !== session.studentId) return <Navigate to={`/student/${session.studentId}`} replace />;
  return children;
}
