import { useEffect, useState } from "react";
import { apiFetch } from "../../lib/api";

type Index = {
  name: string;
  level?: number;
  change_pct?: number | null;
  available: boolean;
  type?: string;
  as_of?: string;
};

/** Slim live strip with NIFTY 50 / SENSEX / NIFTY Bank (free Yahoo data, ~15 min delayed). */
export default function MarketTicker() {
  const [items, setItems] = useState<Index[]>([]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await apiFetch("/api/market/indices");
        if (!response.ok) return;
        const data = await response.json();
        if (!cancelled && Array.isArray(data.indices)) setItems(data.indices);
      } catch {
        /* the ticker is optional */
      }
    };
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const live = items.filter((i) => i.available && typeof i.level === "number");
  if (!live.length) return <div className="px-4 py-2 text-xs">Market quotes unavailable</div>;
  const delayed = live.every(i => i.type === "LIVE_DELAYED" && i.as_of && Date.now() - Date.parse(i.as_of) < 30 * 60000);

  return (
    <div className="ticker border-b border-slate-200/60 text-xs dark:border-slate-800/60">
      <div className="scrollbar-hide mx-auto flex max-w-[1600px] items-center gap-6 overflow-x-auto px-4 py-1.5">
        <span className="flex shrink-0 items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
          {delayed ? "Delayed quotes" : live.every(i => i.type === "LAST_CLOSE") ? "Last close" : "Latest available quotes"}
          <span className="font-normal text-slate-400">{delayed ? "≈15 min delay" : "Not live"}</span>
        </span>
        {live.map((i) => {
          const change = i.change_pct ?? null;
          const up = (change ?? 0) >= 0;
          return (
            <span key={i.name} className="flex shrink-0 items-center gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-200">{i.name}</span>
              <span title={i.as_of}>{i.as_of?.slice(0,10)}</span>
              <span className="text-slate-600 dark:text-slate-300">
                {(i.level as number).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
              </span>
              {change !== null && (
                <span className={up ? "font-semibold text-emerald-600 dark:text-emerald-400" : "font-semibold text-red-500"}>
                  {up ? "▲" : "▼"} {Math.abs(change).toFixed(2)}%
                </span>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}
