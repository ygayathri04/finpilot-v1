import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Brain, Compass, FlaskConical, Home, LineChart, Scale, Search } from "lucide-react";
import { apiFetch } from "../../lib/api";

type Company = { symbol: string; company_name: string };

const PAGES = [
  { label: "Home", hint: "Dashboard", path: "/", icon: Home },
  { label: "My Stocks", hint: "Holdings and reports", path: "/stocks", icon: LineChart },
  { label: "Explore & Watchlist", hint: "Search, watch, alerts", path: "/explore", icon: Compass },
  { label: "Intelligence", hint: "Why did a stock move?", path: "/intelligence", icon: Brain },
  { label: "Compare", hint: "Compare stocks", path: "/compare", icon: Scale },
  { label: "What-If Simulator", hint: "Stress-test your portfolio", path: "/simulator", icon: FlaskConical },
];

export const OPEN_PALETTE_EVENT = "finpilot:open-palette";

/** Ctrl/Cmd + K: jump to a page or analyze any NSE stock. */
export default function CommandPalette() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [companies, setCompanies] = useState<Company[]>([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (open) window.setTimeout(() => inputRef.current?.focus(), 30);
    else {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQuery("");
      setCompanies([]);
      setActive(0);
    }
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (!open || q.length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCompanies([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const response = await apiFetch(`/api/companies/search?q=${encodeURIComponent(q)}`);
        if (response.ok) setCompanies((await response.json()).slice(0, 6));
      } catch {
        setCompanies([]);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, open]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages = PAGES.filter((p) => !q || p.label.toLowerCase().includes(q) || p.hint.toLowerCase().includes(q)).map((p) => ({
      key: p.path, label: p.label, hint: p.hint, icon: p.icon, path: p.path,
    }));
    const stocks = companies.map((c) => ({
      key: `s-${c.symbol}`, label: `Analyze ${c.symbol}`, hint: c.company_name, icon: Brain, path: `/intelligence?symbol=${c.symbol}`,
    }));
    return [...stocks, ...pages];
  }, [query, companies]);

  const go = (path: string) => {
    setOpen(false);
    navigate(path);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-start justify-center bg-slate-950/50 px-4 pt-[12vh] backdrop-blur-sm" onClick={() => setOpen(false)}>
      <div
        className="palette w-full max-w-xl overflow-hidden rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Command palette"
      >
        <div className="flex items-center gap-3 border-b border-slate-200/70 px-4 dark:border-slate-700">
          <Search size={18} className="text-slate-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, items.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter" && items[active]) {
                go(items[active].path);
              }
            }}
            placeholder="Search a stock or jump to a page..."
            className="w-full bg-transparent py-4 text-sm outline-none"
          />
          <kbd className="rounded-md border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-500 dark:border-slate-600">Esc</kbd>
        </div>

        <ul className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-500">No matches.</li>}
          {items.map((item, i) => {
            const Icon = item.icon;
            return (
              <li key={item.key}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(item.path)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                    i === active ? "palette-active" : "hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-indigo-600 dark:bg-slate-800 dark:text-indigo-300">
                    <Icon size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{item.label}</span>
                    <span className="block truncate text-xs text-slate-500 dark:text-slate-400">{item.hint}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
