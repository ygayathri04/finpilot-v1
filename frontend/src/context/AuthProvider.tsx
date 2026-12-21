import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { AuthContext } from "./auth-context";
import type { AuthContextValue } from "./auth-context";
import {
  API_BASE,
  SESSION_EVENT,
  getSession,
  setSession,
} from "../lib/api";
import type { Session } from "../lib/api";

async function authRequest(
  path: string,
  body: Record<string, string>
): Promise<Session> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Something went wrong. Please try again.");
  }
  return data as Session;
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<Session | null>(getSession);

  // Stay in sync when apiFetch logs the user out (expired token) or another tab changes it.
  useEffect(() => {
    const sync = () => setSessionState(getSession());
    window.addEventListener(SESSION_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SESSION_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setSession(await authRequest("/api/auth/login", { email, password }));
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string, mobile: string) => {
      setSession(
        await authRequest("/api/auth/register", { name, email, password, mobile })
      );
    },
    []
  );

  const logout = useCallback(() => setSession(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({ session, login, register, logout }),
    [session, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
