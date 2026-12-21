import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  Brain,
  Compass,
  FlaskConical,
  Home,
  LineChart,
  LogOut,
  Scale,
  Search,
} from "lucide-react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import ThemeToggle from "./ThemeToggle";
import { useAuth } from "../context/auth-context";
import { OPEN_PALETTE_EVENT } from "./ui/CommandPalette";
import { apiFetch } from "../lib/api";

type NavbarProps = {
  darkMode: boolean;
  onToggleTheme: () => void;
};

type Notification = {
  id: number;
  symbol: string;
  message: string;
  is_read: boolean;
  created_at: string;
};

const navigation = [
  { name: "Home", path: "/", icon: Home, end: true, chip: "chip-indigo" },
  { name: "My Stocks", path: "/stocks", icon: LineChart, chip: "chip-emerald" },
  { name: "Explore & Watchlist", path: "/explore", icon: Compass, chip: "chip-sky" },
  { name: "Intelligence", path: "/intelligence", icon: Brain, chip: "chip-fuchsia" },
  { name: "Compare", path: "/compare", icon: Scale, chip: "chip-amber" },
  { name: "What-If Simulator", path: "/simulator", icon: FlaskConical, chip: "chip-violet" },
  { name: "Time Machine", path: "/time-machine", icon: FlaskConical, chip: "chip-violet" },
];

export default function Navbar({ darkMode, onToggleTheme }: NavbarProps) {
  const { session, logout } = useAuth();
  const navigate = useNavigate();
  const location=useLocation();
  const accountRef=useRef<HTMLDivElement>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(()=>{setAccountOpen(false);setBellOpen(false)},[location.pathname,session?.user.id]);
  useEffect(()=>{if(!accountOpen)return;const outside=(e:PointerEvent)=>{if(!accountRef.current?.contains(e.target as Node))setAccountOpen(false)};const escape=(e:KeyboardEvent)=>{if(e.key==="Escape")setAccountOpen(false)};document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape);return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape)}},[accountOpen]);

  const loadNotifications = useCallback(async () => {
    try {
      const response = await apiFetch("/api/alerts/notifications/list");
      if (!response.ok) return;
      const data = await response.json();
      setNotifications(
        Array.isArray(data.notifications) ? data.notifications : []
      );
    } catch {
      /* the bell is optional - stay quiet if the API is down */
    }
  }, []);

  const loggedIn = Boolean(session);

  useEffect(() => {
    if (!loggedIn) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadNotifications();
    const timer = window.setInterval(loadNotifications, 60_000);
    const refresh = () => void loadNotifications();
    window.addEventListener("finpilot:notifications-refresh", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("finpilot:notifications-refresh", refresh);
    };
  }, [loggedIn, loadNotifications]);

  const unread = notifications.filter((n) => !n.is_read).length;

  const openBell = async () => {
    const next = !bellOpen;
    setBellOpen(next);
    setAccountOpen(false);
    if (next && unread > 0) {
      await apiFetch("/api/alerts/notifications/read", { method: "POST" });
      void loadNotifications();
    }
  };

  return (
    <header className={session?"fp-nav fp-nav-authed":"fp-nav"}>
      <div className="fp-nav-inner">
        {/* F logo: opens the account menu */}
        <div ref={accountRef} className="fp-brand relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setAccountOpen((open) => !open);
              setBellOpen(false);
            }}
            aria-label="Open account menu"
            aria-expanded={accountOpen}
            className="flex items-center gap-2"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-lg">
              F
            </span>
            <span className="fp-brand-text text-left">
              <span className="block text-sm font-bold text-slate-900 dark:text-white">
                FinPilot
              </span>
              <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                Stock Intelligence
              </span>
            </span>
          </button>

          {accountOpen && (
            <div className="absolute left-0 top-12 z-[60] w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              {session ? (
                <>
                  <div className="mb-3 border-b border-slate-100 pb-3 dark:border-slate-800">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {session.user.name}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                      {session.user.email}
                    </p>
                  </div>
                  <button type="button" className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800" onClick={()=>{setAccountOpen(false);navigate("/profile")}}>Account settings</button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      logout();
                      navigate("/login");
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <LogOut size={16} />
                    Log out
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    navigate("/login");
                  }}
                  className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Log in
                </button>
              )}
            </div>
          )}
        </div>

        {/* Main navigation */}
        {session && (
          <nav className="fp-nav-links">
            {navigation.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  className={({ isActive }) =>
                    [
                      "fp-nav-link group",
                      isActive
                        ? "bg-indigo-600 text-white"
                        : "text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-white",
                    ].join(" ")
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-lg text-white transition group-hover:scale-110 ${
                          isActive ? "bg-white/25" : `${item.chip} shadow-sm`
                        }`}
                      >
                        <Icon size={15} />
                      </span>
                      <span>{item.name}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        )}
        {!session && <div className="flex-1" />}

        {/* Global controls */}
        <div className="fp-nav-controls relative flex shrink-0 items-center gap-2">
          {session && (
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))}
              className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-500 transition hover:bg-slate-100 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
              aria-label="Search stocks and pages"
              title="Search (Ctrl/Cmd + K)"
            >
              <Search size={15} />
              <span className="hidden lg:inline">Search</span>
              <kbd className="hidden rounded border border-slate-300 px-1 text-[10px] dark:border-slate-600 lg:inline">⌘K</kbd>
            </button>
          )}

          <ThemeToggle darkMode={darkMode} onToggle={onToggleTheme} />

          {session && (
            <>
              <button
                type="button"
                onClick={openBell}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Notifications"
                title="Notifications"
              >
                <Bell size={17} />
                {unread > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                    {unread}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 top-12 z-[60] w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <p className="mb-2 text-sm font-semibold">
                    Triggered alerts
                  </p>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-500">
                      Nothing has triggered yet. Create alerts from Explore &
                      Watchlist.
                    </p>
                  ) : (
                    <ul className="max-h-72 space-y-2 overflow-y-auto">
                      {notifications.slice(0, 15).map((n) => (
                        <li
                          key={n.id}
                          className="rounded-lg bg-slate-50 p-2 text-xs dark:bg-slate-800"
                        >
                          <span className="font-semibold">{n.symbol}</span>{" "}
                          {n.message}
                          <span className="mt-1 block text-[10px] text-slate-400">
                            {new Date(n.created_at).toLocaleString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}
