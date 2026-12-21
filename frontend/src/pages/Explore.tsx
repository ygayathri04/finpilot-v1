import { useCallback, useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch, uid } from "../lib/api";
import AlertsPanel, { ALERT_LABELS } from "../components/AlertsPanel";
import PageHero from "../components/ui/PageHero";
import { Compass as HeroCompass } from "lucide-react";

type Company = {
  symbol: string;
  company_name: string;
  sector: string | null;
};

type WatchItem = { id: number; symbol: string };

type QuoteState =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ok";
      price: number;
      previousClose: number | null;
      changePercent: number | null;
      dataDate: string;
      source: string;
      dataType: string;
      asOf: string | null;
    };

async function loadQuote(symbol: string): Promise<QuoteState> {
  try {
    const response = await apiFetch(`/api/market/${encodeURIComponent(symbol)}`);
    if (!response.ok) return { status: "error" };
    const data = await response.json();
    const price = Number(data.price);
    const previousClose =
      data.previousClose != null && Number(data.previousClose) > 0
        ? Number(data.previousClose)
        : null;
    if (!Number.isFinite(price)) return { status: "error" };
    return {
      status: "ok",
      price,
      previousClose,
      // Only calculated from a real previous close - never guessed.
      changePercent:
        previousClose !== null ? ((price - previousClose) / previousClose) * 100 : null,
      dataDate: String(data.dataDate ?? ""),
      source: String(data.source ?? "unknown"),
      dataType: String(data.dataType ?? ""),
      asOf: data.asOf ? String(data.asOf) : null,
    };
  } catch {
    return { status: "error" };
  }
}

// Stable, colourful avatar per symbol.
const AVATARS: [string, string][] = [
  ["#6366f1", "#8b5cf6"], ["#0ea5e9", "#06b6d4"], ["#10b981", "#14b8a6"],
  ["#f59e0b", "#f97316"], ["#ec4899", "#d946ef"], ["#ef4444", "#f97316"],
];
function avatarStyle(symbol: string): CSSProperties {
  let h = 0;
  for (const c of symbol) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [a, b] = AVATARS[h % AVATARS.length];
  return { "--a": a, "--b": b } as CSSProperties;
}

function freshness(q: { dataType: string; asOf: string | null; dataDate: string }): string {
  if (q.dataType === "LIVE_DELAYED") {
    return `Live (≈15 min delay)${q.asOf ? ` · ${new Date(q.asOf).toLocaleTimeString()}` : ""}`;
  }
  if (q.dataType === "LAST_CLOSE") return `Market closed · last close ${q.dataDate}`;
  return `End of day ${q.dataDate}`;
}

function QuoteLine({ quote }: { quote?: QuoteState }) {
  if (!quote || quote.status === "loading") {
    return <p className="text-sm text-slate-400">Loading price...</p>;
  }
  if (quote.status === "error") {
    return <p className="text-sm text-amber-600">Price unavailable right now</p>;
  }
  const change = quote.changePercent;
  return (
    <div>
      <p className="text-xl font-bold">
        ₹{quote.price.toLocaleString("en-IN", { maximumFractionDigits: 2 })}{" "}
        <span
          className={`text-sm font-semibold ${
            change === null ? "text-slate-400" : change >= 0 ? "text-emerald-600" : "text-red-500"
          }`}
        >
          {change === null ? "—" : `${change >= 0 ? "+" : ""}${change.toFixed(2)}%`}
        </span>
      </p>
      <p className="text-xs text-slate-500">
        Prev close{" "}
        {quote.previousClose !== null ? `₹${quote.previousClose.toLocaleString("en-IN")}` : "unavailable"}
        {" · "}
        {freshness(quote)} · {quote.source}
      </p>
    </div>
  );
}

export default function Explore() {
  const [view,setView]=useState<"all"|"watchlist"|"alerts">("all");
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Company[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [watchlist, setWatchlist] = useState<WatchItem[]>([]);
  const [quotes, setQuotes] = useState<Record<string, QuoteState>>({});
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [alertFor, setAlertFor] = useState<string | null>(null);
  const [alertType, setAlertType] = useState("price_above");
  const [alertValue, setAlertValue] = useState("");
  const [alertBusy, setAlertBusy] = useState(false);
  const [alertsVersion, setAlertsVersion] = useState(0);
  const [manualSymbol, setManualSymbol] = useState<string | null>(null);

  const fetchQuotes = useCallback((symbols: string[], silent = false) => {
    const fresh = [...new Set(symbols)];
    if (!silent) {
      setQuotes((cur) => {
        const next = { ...cur };
        fresh.forEach((s) => {
          if (!next[s] || next[s].status === "error") next[s] = { status: "loading" };
        });
        return next;
      });
    }
    fresh.forEach((s) => {
      void loadQuote(s).then((q) =>
        setQuotes((cur) => {
          // On a silent refresh, keep the last good price rather than flashing an error.
          if (silent && q.status === "error" && cur[s]?.status === "ok") return cur;
          return { ...cur, [s]: q };
        })
      );
    });
  }, []);

  const loadWatchlist = useCallback(async () => {
    try {
      const response = await apiFetch(`/api/watchlist/${uid()}`);
      if (!response.ok) throw new Error();
      const data: WatchItem[] = await response.json();
      setWatchlist(data);
      fetchQuotes(data.map((d) => d.symbol));
    } catch {
      setMessage({ kind: "error", text: "Could not load your watchlist." });
    }
  }, [fetchQuotes]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadWatchlist();
  }, [loadWatchlist]);

  // Debounced search against the PostgreSQL-backed NSE company list.
  useEffect(() => {
    const q = query.trim();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setManualSymbol(null);
    if (q.length < 1) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setResults([]);
      setSearchError("");
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        setSearching(true);
        setSearchError("");
        const response = await apiFetch(`/api/companies/search?q=${encodeURIComponent(q)}`);
        if (!response.ok) throw new Error();
        const data: Company[] = await response.json();
        setResults(data.slice(0, 8));
        fetchQuotes(data.slice(0, 8).map((c) => c.symbol));
      } catch {
        setSearchError("Search failed. Check that the backend is running.");
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query, fetchQuotes]);

  // Refresh every visible price once a minute.
  useEffect(() => {
    const timer = window.setInterval(() => {
      fetchQuotes([...watchlist.map((w) => w.symbol), ...results.map((r) => r.symbol)], true);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [watchlist, results, fetchQuotes]);

  const watchedItem = (symbol: string) => watchlist.find((w) => w.symbol === symbol);

  const toggleWatch = async (symbol: string) => {
    setMessage(null);
    const existing = watchedItem(symbol);
    try {
      if (existing) {
        const response = await apiFetch(`/api/watchlist/${existing.id}`, { method: "DELETE" });
        if (!response.ok) throw new Error("Could not remove this stock.");
        setWatchlist((cur) => cur.filter((w) => w.id !== existing.id));
        setMessage({ kind: "ok", text: `${symbol} removed from your watchlist.` });
      } else {
        const response = await apiFetch("/api/watchlist", {
          method: "POST",
          body: JSON.stringify({ symbol }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "Could not add this stock.");
        setWatchlist((cur) => [...cur, data]);
        fetchQuotes([symbol]);
        setMessage({ kind: "ok", text: `${symbol} added to your watchlist.` });
      }
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Something went wrong." });
    }
  };

  const openAlert = (symbol: string) => {
    setAlertFor(symbol);
    setAlertType("price_above");
    setAlertValue("");
    setMessage(null);
  };

  const saveAlert = async () => {
    if (!alertFor) return;
    const value = Number(alertValue);
    if (!Number.isFinite(value) || value <= 0) {
      setMessage({ kind: "error", text: "Enter a value greater than zero." });
      return;
    }
    try {
      setAlertBusy(true);
      const response = await apiFetch("/api/alerts", {
        method: "POST",
        body: JSON.stringify({ symbol: alertFor, alert_type: alertType, target_value: value }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not create the alert.");
      const savedFor = alertFor;
      setAlertFor(null);
      // Evaluate immediately so an alert that is already true fires now, and tell the user the outcome.
      let outcome = "You'll see it under the bell when it triggers.";
      try {
        const check = await apiFetch("/api/alerts/check-now", { method: "POST" });
        const result = await check.json().catch(() => ({}));
        if (check.ok) {
          if (result.noPrice?.includes(savedFor)) outcome = `Saved, but no price is available for ${savedFor} right now, so it can't be checked yet.`;
          else if (result.fired > 0) outcome = "It already matched the current price, so it triggered - see the bell.";
          else outcome = "It's active and doesn't match the current price yet. You'll see it under the bell when it triggers.";
        }
      } catch {
        /* the background worker will still check it */
      }
      setMessage({ kind: "ok", text: `Alert saved for ${savedFor}. ${outcome}` });
      setAlertsVersion((v) => v + 1);
      window.dispatchEvent(new Event("finpilot:notifications-refresh"));
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Could not create the alert." });
    } finally {
      setAlertBusy(false);
    }
  };

  // A render function (not a nested component) so inputs keep focus while typing.
  const renderCard = (symbol: string, name?: string, sector?: string | null) => {
    const watched = Boolean(watchedItem(symbol));
    return (
      <article key={symbol} className="fp-discovery-card rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="avatar flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-md"
              style={avatarStyle(symbol)}
            >
              {symbol.slice(0, 2)}
            </span>
            <div className="min-w-0">
              <h3 className="text-lg font-bold">{symbol}</h3>
              {name && <p className="truncate text-sm text-slate-500">{name}</p>}
              {sector && <p className="text-xs text-slate-400">{sector}</p>}
            </div>
          </div>
          {watched && (
            <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
              Watching
            </span>
          )}
        </div>

        <div className="mt-3">
          <QuoteLine quote={quotes[symbol]} />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={() => navigate(`/intelligence?symbol=${symbol}`)}
            className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Analyze
          </button>
          <button
            onClick={() => openAlert(symbol)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Price alert
          </button>
          <button
            onClick={() => void toggleWatch(symbol)}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
              watched
                ? "border-red-500/20 text-red-500 hover:bg-red-500/5"
                : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            }`}
          >
            {watched ? "Remove" : "+ Watchlist"}
          </button>
        </div>

        {alertFor === symbol && (
          <div className="mt-4 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
            <select
              value={alertType}
              onChange={(e) => setAlertType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {Object.entries(ALERT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <div className="mt-2 flex gap-2">
              <input
                value={alertValue}
                onChange={(e) => setAlertValue(e.target.value)}
                inputMode="decimal"
                placeholder={alertType.startsWith("change") ? "Percent, e.g. 3" : "Price in ₹"}
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                onClick={() => void saveAlert()}
                disabled={alertBusy}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {alertBusy ? "Saving..." : "Save"}
              </button>
              <button
                onClick={() => setAlertFor(null)}
                className="rounded-lg px-2 text-sm text-slate-500"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="fp-workspace fp-explore">
      <div className="mx-auto max-w-7xl space-y-5">
        <PageHero
          eyebrow="FinPilot"
          title="Explore & Watchlist"
          subtitle="Search NSE companies, watch the ones you care about, analyze what moved them and set price alerts."
          icon={HeroCompass}
          accent="sky"
        />

        <div className="fp-tab-strip">{(["all","watchlist","alerts"] as const).map(v=><button key={v} onClick={()=>setView(v)} className={view===v?"rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white":"rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold dark:border-slate-700"}>{v==="all"?"Discover":v==="watchlist"?"Watchlist":"Price alerts"}</button>)}</div>
        {view==="all"&&<div className="fp-search-box"><label className="block text-sm font-semibold mb-2" htmlFor="discover-search">Find an NSE company</label>
          <input
            id="discover-search" value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by company name or ticker, e.g. Tata or RELIANCE"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
          />
          {!query.trim()&&<div className="fp-quick-search">{["TCS","INFY","RELIANCE","HDFCBANK","SBIN"].map(s=><button key={s} onClick={()=>setQuery(s)}>{s} ↗</button>)}</div>}{message && (
            <p
              className={`mt-3 rounded-xl border p-3 text-sm ${
                message.kind === "ok"
                  ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-600"
                  : "border-red-500/20 bg-red-500/10 text-red-500"
              }`}
            >
              {message.text}
            </p>
          )}
        </div>}

        {view==="all"&&query.trim() && (
          <section>
            <h2 className="mb-3 text-lg font-bold">Search results</h2>
            {searching ? (
              <p className="text-sm text-slate-500">Searching...</p>
            ) : searchError ? (
              <p className="text-sm text-red-500">{searchError}</p>
            ) : results.length === 0 ? (
              <div className="text-sm text-slate-500">
                <p>No NSE companies matched “{query.trim()}” in the company list.</p>
                {/^[A-Za-z0-9&.-]{1,20}$/.test(query.trim()) && (
                  <button
                    onClick={() => {
                      const sym = query.trim().toUpperCase();
                      setManualSymbol(sym);
                      fetchQuotes([sym]);
                    }}
                    className="mt-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    Try “{query.trim().toUpperCase()}” as an NSE ticker anyway
                  </button>
                )}
                {manualSymbol && (
                  <div className="mt-3 fp-discovery-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{renderCard(manualSymbol)}</div>
                )}
              </div>
            ) : (
              <div className="fp-discovery-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {results.map((c) => renderCard(c.symbol, c.company_name, c.sector))}
              </div>
            )}
          </section>
        )}

        {view!=="alerts"&&<section>
          <h2 className="mb-3 text-lg font-bold">Your watchlist</h2>
          {watchlist.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="font-semibold">Your watchlist is empty</p>
              <p className="mt-1 text-sm text-slate-500">Search for a company above and add it.</p>
            </div>
          ) : (
            <div className="fp-discovery-grid grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {watchlist.map((w) => renderCard(w.symbol))}
            </div>
          )}
        </section>}

        {view!=="watchlist"&&<AlertsPanel refreshKey={alertsVersion} />}
      </div>
    </div>
  );
}
