import { useEffect, useMemo, useState } from "react";
import { apiFetch, pid } from "../lib/api";

type HistoryPoint = { date: string; close: number };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

async function loadHistory(symbol: string): Promise<HistoryPoint[]> {
  const response = await apiFetch(`/api/market/${encodeURIComponent(symbol)}/history?range=3M`);
  if (!response.ok) throw new Error(symbol);
  const data = await response.json();
  return Array.isArray(data.history) ? data.history : [];
}

async function loadEarningsDates(symbol: string): Promise<string[]> {
  const response = await apiFetch(`/api/intelligence/${encodeURIComponent(symbol)}`);
  if (!response.ok) return [];
  const data = await response.json();
  const events: { type?: string; publishedAt?: string; date?: string }[] = Array.isArray(data.news) ? data.news : [];
  return events
    .filter((e) => e.type === "EARNINGS")
    .map((e) => String(e.publishedAt || e.date || "").slice(0, 10))
    .filter(Boolean);
}

export default function PortfolioCalendar() {
  const [selected,setSelected]=useState<string|null>(null);
  const [contributions,setContributions]=useState<Record<string,Record<string,number>>>({});
  const [pnl, setPnl] = useState<Record<string, number>>({});
  const [earnings, setEarnings] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState("");
  const [monthOffset, setMonthOffset] = useState(0);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await apiFetch(`/api/holdings/${pid()}`);
        if (!response.ok) throw new Error();
        const holdings: { symbol: string; quantity: string | number }[] = await response.json();

        const qty: Record<string, number> = {};
        holdings.forEach((h) => {
          qty[h.symbol] = (qty[h.symbol] ?? 0) + Number(h.quantity);
        });
        const symbols = Object.keys(qty);
        if (symbols.length === 0) {
          setNote("Add holdings to see your daily profit and loss here.");
          return;
        }

        const settled = await Promise.allSettled(symbols.map(loadHistory));
        const totals: Record<string, number> = {};
        const detail:Record<string,Record<string,number>>={};
        const missing: string[] = [];
        settled.forEach((result, i) => {
          if (result.status !== "fulfilled" || result.value.length < 2) {
            missing.push(symbols[i]);
            return;
          }
          const rows = result.value.filter(r=>Number.isFinite(r.close)).sort((a,b)=>a.date.localeCompare(b.date));
          for (let k = 1; k < rows.length; k++) {
            (detail[rows[k].date] ??= {})[symbols[i]]=qty[symbols[i]]*(rows[k].close-rows[k-1].close);
            totals[rows[k].date] = (totals[rows[k].date] ?? 0) + qty[symbols[i]] * (rows[k].close - rows[k - 1].close);
          }
        });
        setPnl(totals);setContributions(detail);
        setNote(
          `Estimated using current quantities and provider historical prices. Latest session may be provisional; missing dates are not zero returns.${missing.length ? ` No history for ${missing.join(", ")} - excluded.` : ""}`
        );

        const ev = await Promise.allSettled(symbols.slice(0, 6).map(loadEarningsDates));
        const map: Record<string, string[]> = {};
        ev.forEach((r, i) => {
          if (r.status !== "fulfilled") return;
          r.value.forEach((d) => {
            map[d] = [...(map[d] ?? []), symbols[i]];
          });
        });
        setEarnings(map);
      } catch {
        setNote("Could not load calendar data.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const view = useMemo(() => {
    const base = new Date();
    base.setDate(1);
    base.setMonth(base.getMonth() + monthOffset);
    const year = base.getFullYear();
    const month = base.getMonth();
    const first = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // Monday-first
    const cells: (string | null)[] = Array(lead).fill(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    }
    return { label: first.toLocaleString("en-IN", { month: "long", year: "numeric" }), cells };
  }, [monthOffset]);

  return (
    <section className="fp-calendar rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">Portfolio activity</h2>
          <div className="mt-1 flex gap-3 text-xs text-slate-500">
            <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-emerald-500" />Profit</span>
            <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-red-500" />Loss</span>
            <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-amber-400" />Earnings</span>
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <button onClick={() => setMonthOffset((m) => m - 1)} disabled={monthOffset <= -2} className="rounded-lg border border-slate-200 px-2 py-1 disabled:opacity-40 dark:border-slate-700">‹</button>
          <span className="w-32 text-center font-semibold">{view.label}</span>
          <button onClick={() => setMonthOffset((m) => m + 1)} disabled={monthOffset >= 0} className="rounded-lg border border-slate-200 px-2 py-1 disabled:opacity-40 dark:border-slate-700">›</button>
        </div>
      </div>

      {loading ? (
        <p className="mt-4 text-sm text-slate-500">Loading calendar...</p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] text-slate-400">
            {WEEKDAYS.map((d) => <div key={d}>{d}</div>)}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {view.cells.map((date, i) => {
              if (!date) return <div key={`b${i}`} />;
              const value = pnl[date];
              const earn = earnings[date];
              const tone = earn
                ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                : value === undefined
                  ? "bg-slate-50 text-slate-400 dark:bg-slate-800/50"
                  : value >= 0
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                    : "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300";
              const title = [
                value !== undefined ? `P/L ₹${value.toFixed(0)}` : "No market data",
                earn ? `Earnings: ${earn.join(", ")}` : "",
              ].filter(Boolean).join(" · ");
              return (
                <button type="button" onClick={()=>setSelected(date)} key={date} title={title} className={`fp-calendar-day rounded-md p-1 text-xs ${tone}`}>
                  <div className="font-semibold">{Number(date.slice(8))}</div>
                  {value !== undefined && (
                    <div className="fp-cal-amount text-[10px] sm:block">{value >= 0 ? "+" : "−"}₹{Math.abs(Math.round(value))}</div>
                  )}
                </button>
              );
            })}
          </div>
          {selected&&<div className="mt-3 rounded border p-3"><button className="float-right underline" onClick={()=>setSelected(null)}>Close</button><strong>{selected} · Estimated change</strong>{Object.entries(contributions[selected]||{}).map(([symbol,v])=><p key={symbol}>{symbol}: {v.toLocaleString("en-IN",{style:"currency",currency:"INR"})}</p>)}{pnl[selected]===undefined?<p>No market data for this date.</p>:<p>Total available: {pnl[selected].toLocaleString("en-IN",{style:"currency",currency:"INR"})}</p>}</div>}
          {note && <p className="mt-3 text-xs text-slate-500">{note}</p>}
        </>
      )}
    </section>
  );
}
