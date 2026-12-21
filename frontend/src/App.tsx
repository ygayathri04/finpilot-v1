import { useEffect, useLayoutEffect, useState } from "react";
import type { ReactElement } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

import Dashboard from "./pages/Dashboard";
import Intelligence from "./pages/Intelligence";
import Stocks from "./pages/Stocks";
import Explore from "./pages/Explore";
import Compare from "./pages/Compare";
import Simulator from "./pages/Simulator";

import TimeMachine from "./pages/TimeMachine";
import Login from "./pages/Login";
import Profile from "./pages/Profile";

import Navbar from "./components/Navbar";
import Chatbot from "./components/Chatbot";
import MarketTicker from "./components/ui/MarketTicker";
import MobileTabBar from "./components/ui/MobileTabBar";
import CommandPalette from "./components/ui/CommandPalette";
import AuthProvider from "./context/AuthProvider";
import { useAuth } from "./context/auth-context";

// Every page change starts at the top. Belt and braces: reset before paint, after the first frame,
// and once more shortly after (pages that load data grow after they mount).
function ScrollToTop() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
  }, []);

  useLayoutEffect(() => {
    const reset = () => {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    reset();
    const frame = window.requestAnimationFrame(reset);
    const later = window.setTimeout(reset, 150);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(later);
    };
  }, [pathname, search]);

  return null;
}

function Protected({ children }: { children: ReactElement }) {
  const { session } = useAuth();
  const location = useLocation();

  if (!session) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }
  return children;
}

function Shell() {
  const { session } = useAuth();
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem("finpilot-theme") === "dark";
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem("finpilot-theme", darkMode ? "dark" : "light");
  }, [darkMode]);

  return (
    <div className={`app-bg min-h-screen text-slate-900 transition-colors dark:text-slate-100 ${session?"fp-app-auth":""}`}>
      <ScrollToTop />
      <Navbar
        darkMode={darkMode}
        onToggleTheme={() => setDarkMode((current) => !current)}
      />

      <div className="fp-app-content">{session && <MarketTicker />}

      <main className="pb-20 md:pb-0">
        
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route path="/" element={<Protected><Dashboard /></Protected>} />
          <Route path="/stocks" element={<Protected><Stocks /></Protected>} />
          <Route path="/explore" element={<Protected><Explore /></Protected>} />
          <Route path="/intelligence" element={<Protected><Intelligence /></Protected>} />
          <Route path="/compare" element={<Protected><Compare /></Protected>} />
          <Route path="/time-machine" element={<Protected><TimeMachine key={session?.user.id}/></Protected>} />
          <Route path="/simulator" element={<Protected><Simulator /></Protected>} />

          {/* Pages that were merged into others */}
          <Route path="/watchlist" element={<Navigate to="/explore" replace />} />
          <Route path="/alerts" element={<Navigate to="/explore" replace />} />
          <Route path="/reports" element={<Navigate to="/stocks" replace />} />
          <Route path="/calendar" element={<Navigate to="/" replace />} />
          <Route path="/news" element={<Navigate to="/intelligence" replace />} />
          <Route path="/companies" element={<Navigate to="/explore" replace />} />
          <Route path="/ai" element={<Navigate to="/" replace />} />
          <Route path="/profile" element={<Protected><Profile /></Protected>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main></div>

      {session && <MobileTabBar />}
      {session && <CommandPalette />}

      {/* Global floating assistant - available on every page once logged in */}
      {session && <Chatbot />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
