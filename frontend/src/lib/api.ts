// One place for the API base URL, the login session and authenticated fetches.
export const API_BASE: string =
  import.meta.env.VITE_API_URL || "http://localhost:5001";

export type SessionUser = {
  id: number;
  name: string;
  email: string;
};

export type Session = {
  token: string;
  user: SessionUser;
  portfolioId: number | null;
};

const KEY = "finpilot-session";
export const SESSION_EVENT = "finpilot:session";

export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function setSession(session: Session | null): void {
  if (session) {
    localStorage.setItem(KEY, JSON.stringify(session));
  } else {
    localStorage.removeItem(KEY);
  }
  window.dispatchEvent(new Event(SESSION_EVENT));
}

/** Id of the logged-in user (0 when logged out). */
export const uid = (): number => getSession()?.user.id ?? 0;

/** Id of the logged-in user's portfolio (0 when none). */
export const pid = (): number => getSession()?.portfolioId ?? 0;

/**
 * fetch() against the FinPilot API: adds the Bearer token and a JSON content type,
 * and logs the user out if the server says the token is no longer valid.
 */
export async function apiFetch(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  if (!path.startsWith("/api/") || path.includes("\\")) throw new Error("Invalid API path.");
  const headers = new Headers(init.headers);
  const session = getSession();

  if (session) {
    headers.set("Authorization", `Bearer ${session.token}`);
  }
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const url = `${API_BASE}${path}`;
  // Never wait forever: a hung request must not leave a loading screen stuck.
  const response = await fetch(url, {
    ...init,
    headers,
    signal: init.signal ?? AbortSignal.timeout(30_000),
  });

  if (response.status === 401 && session) {
    setSession(null);
  }
  return response;
}
