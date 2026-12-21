import { useEffect, useMemo, useState } from "react";
import { apiFetch, pid } from "../lib/api";

type Lot = {
  id: number | null;
  addedAt: string | null;
  symbol: string;
  quantity: number;
  averagePrice: number;
  invested: number;
  currentPrice: number | null;
  currentValue: number | null;
  profitLoss: number | null;
  returnPercentage: number | null;
  priceDate: string | null;
};

type AnalyticsResponse = { holdings: Lot[]; dataComplete: boolean; unpricedSymbols: string[]; priceSource?: string | null };

const inr = (n: number | null, digits = 2) =>
  n === null ? "—" : n.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const pct = (n: number | null) => (n === null ? "—" : `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`);
const day = (iso: string | null) => (iso ? iso.slice(0, 10) : "—");

type Totals = { invested: number; value: number; pl: number; ret: number | null; priced: number };

function totalsOf(lots: Lot[]): Totals {
  const priced = lots.filter((l) => l.currentValue !== null);
  const pricedInvested = priced.reduce((t, l) => t + l.invested, 0);
  const value = priced.reduce((t, l) => t + (l.currentValue ?? 0), 0);
  return {
    invested: lots.reduce((t, l) => t + l.invested, 0),
    value,
    pl: value - pricedInvested,
    ret: pricedInvested > 0 ? ((value - pricedInvested) / pricedInvested) * 100 : null,
    priced: priced.length,
  };
}

function csvCell(v: string | number | null): string {
  const s = v === null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function ReportsPanel() {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await apiFetch(`/api/analytics/${pid()}`);
        if (!response.ok) throw new Error();
        const json: AnalyticsResponse = await response.json();
        setData(json);
        setError("");
        // Keep the user's stock selection on refresh; select everything on first load.
        setSelected((cur) => (cur.length ? cur : [...new Set(json.holdings.map((h) => h.symbol))]));
      } catch {
        setError("Could not load report data. Make sure the backend is running.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    };
    void load();
    // Prices move: refresh the on-screen figures every minute.
    const timer = window.setInterval(() => void load(), 60_000);
    return () => window.clearInterval(timer);
  }, [reloadKey]);

  const symbols = useMemo(() => [...new Set((data?.holdings ?? []).map((h) => h.symbol))], [data]);

  const lots = useMemo(
    () =>
      (data?.holdings ?? []).filter((l) => {
        if (!selected.includes(l.symbol)) return false;
        const added = day(l.addedAt);
        if (from && added < from) return false;
        if (to && added > to) return false;
        return true;
      }),
    [data, selected, from, to]
  );

  const totals = totalsOf(lots);
  const generatedAt = new Date();
  const rangeText = `${from || "beginning"} to ${to || "today"}`;

  const bySymbol = useMemo(() => {
    const groups = new Map<string, Lot[]>();
    lots.forEach((l) => groups.set(l.symbol, [...(groups.get(l.symbol) ?? []), l]));
    return [...groups.entries()].map(([symbol, group]) => {
      const qty = group.reduce((t, l) => t + l.quantity, 0);
      const invested = group.reduce((t, l) => t + l.invested, 0);
      const t = totalsOf(group);
      return { symbol, qty, avg: qty ? invested / qty : 0, ...t, price: group[0].currentPrice };
    });
  }, [lots]);

  const toggle = (symbol: string) =>
    setSelected((cur) => (cur.includes(symbol) ? cur.filter((s) => s !== symbol) : [...cur, symbol]));

  const downloadCsv = () => {
    const rows: (string | number | null)[][] = [
      ["FinPilot Portfolio Statement"],
      ["Generated", generatedAt.toLocaleString()],
      ["Holdings added between", rangeText],
      ["Stocks", selected.join(" ")],
      ["Prices", `${data?.priceSource ?? "unavailable"}. Blank = price unavailable; excluded from totals.`],
      [],
      ["Stock", "Date added", "Quantity", "Average buy price", "Total investment", "Current price", "Price date", "Current value", "Profit/Loss", "Return %"],
      ...lots.map((l) => [l.symbol, day(l.addedAt), l.quantity, l.averagePrice.toFixed(2), l.invested.toFixed(2), l.currentPrice?.toFixed(2) ?? "", l.priceDate ?? "", l.currentValue?.toFixed(2) ?? "", l.profitLoss?.toFixed(2) ?? "", l.returnPercentage?.toFixed(2) ?? ""]),
      [],
      ["Stock breakdown"],
      ["Stock", "Quantity", "Average buy price", "Total investment", "Current value", "Profit/Loss", "Return %"],
      ...bySymbol.map((b) => [b.symbol, b.qty, b.avg.toFixed(2), b.invested.toFixed(2), b.priced ? b.value.toFixed(2) : "", b.priced ? b.pl.toFixed(2) : "", b.ret?.toFixed(2) ?? ""]),
      [],
      ["Portfolio totals"],
      ["Total investment", totals.invested.toFixed(2)],
      ["Current value (priced holdings)", totals.value.toFixed(2)],
      ["Profit/Loss (priced holdings)", totals.pl.toFixed(2)],
      ["Return %", totals.ret?.toFixed(2) ?? ""],
      ["Realised P/L", "Not recorded - FinPilot does not track sell transactions yet"],
      ["Dividends", "Not recorded"],
      ["Charges", "Not recorded"],
    ];
    const csv = "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `finpilot-statement-${generatedAt.toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printPdf = () => {
    const esc = (v: string) => v.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c] as string);
    const row = (cells: string[]) => `<tr>${cells.map((c, i) => `<td${i ? ' class="n"' : ""}>${esc(c)}</td>`).join("")}</tr>`;
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>FinPilot Statement</title>
<style>body{font:13px system-ui,sans-serif;margin:32px;color:#0f172a}h1{margin:0 0 4px}h2{margin:24px 0 8px;font-size:15px}
table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #e2e8f0;padding:6px 8px;text-align:left}th{background:#f1f5f9}
.n{text-align:right}.muted{color:#64748b}</style></head><body>
<h1>FinPilot Portfolio Statement</h1>
<p class="muted">Generated ${esc(generatedAt.toLocaleString())} · Holdings added ${esc(rangeText)} · Prices: ${esc(data?.priceSource ?? "unavailable")}</p>
<h2>Holdings and activity</h2><table><tr><th>Stock</th><th>Added</th><th class="n">Qty</th><th class="n">Avg buy</th><th class="n">Invested</th><th class="n">Price</th><th class="n">Value</th><th class="n">P/L</th><th class="n">Return</th></tr>
${lots.map((l) => row([l.symbol, day(l.addedAt), String(l.quantity), inr(l.averagePrice), inr(l.invested), inr(l.currentPrice), inr(l.currentValue), inr(l.profitLoss), pct(l.returnPercentage)])).join("")}</table>
<h2>Stock breakdown</h2><table><tr><th>Stock</th><th class="n">Qty</th><th class="n">Avg buy</th><th class="n">Invested</th><th class="n">Value</th><th class="n">P/L</th><th class="n">Return</th></tr>
${bySymbol.map((b) => row([b.symbol, String(b.qty), inr(b.avg), inr(b.invested), b.priced ? inr(b.value) : "—", b.priced ? inr(b.pl) : "—", pct(b.ret)])).join("")}</table>
<h2>Portfolio totals</h2><table>
${row(["Total investment", inr(totals.invested)])}${row(["Current value (priced holdings)", inr(totals.value)])}${row(["Profit/Loss (priced holdings)", inr(totals.pl)])}${row(["Return", pct(totals.ret)])}
${row(["Realised P/L", "Not recorded"])}${row(["Dividends", "Not recorded"])}${row(["Charges", "Not recorded"])}</table>
<p class="muted">Realised P/L, dividends and charges are not recorded because FinPilot does not store sell transactions yet. Holdings without a price are excluded from value and P/L totals. Research and decision support only - not investment advice.</p>
</body></html>`;
    const w = window.open("", "_blank");
    if (!w) {
      setError("Your browser blocked the report window. Allow pop-ups and try again.");
      return;
    }
    w.document.write(html);
    w.document.close();
    w.focus();
    w.print(); // choose "Save as PDF" in the print dialog
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-xl font-bold">Reports & statements</h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Choose stocks and a date range, then download an Excel-compatible statement or save it as a PDF.
      </p>

      {loading ? (
        <p className="mt-4 text-sm text-slate-500">Loading report data...</p>
      ) : error ? (
        <p className="mt-4 text-sm text-red-500">{error}</p>
      ) : symbols.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">Add holdings to generate a report.</p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            {symbols.map((s) => (
              <button
                key={s}
                onClick={() => toggle(s)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  selected.includes(s)
                    ? "border-indigo-600 bg-indigo-600 text-white"
                    : "border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-300"
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-3 text-sm">
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-500">Holdings added from</span>
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-500">to</span>
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800" />
            </label>
            <button
              onClick={() => {
                setRefreshing(true);
                setReloadKey((k) => k + 1);
              }}
              disabled={refreshing}
              className="rounded-lg border border-slate-300 px-4 py-2 font-semibold disabled:opacity-50 dark:border-slate-700"
            >
              {refreshing ? "Refreshing..." : "Refresh prices"}
            </button>
            <button onClick={downloadCsv} disabled={!lots.length} className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
              Download Excel (CSV)
            </button>
            <button onClick={printPdf} disabled={!lots.length} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold disabled:opacity-50 dark:border-slate-700">
              Save as PDF
            </button>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-4">
            {[
              ["Total investment", `₹${inr(totals.invested)}`],
              ["Current value", totals.priced ? `₹${inr(totals.value)}` : "—"],
              ["Profit / Loss", totals.priced ? `₹${inr(totals.pl)}` : "—"],
              ["Return", pct(totals.ret)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="mt-1 font-bold">{value}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Stock</th>
                  <th className="py-2 pr-3 text-right">Qty</th>
                  <th className="py-2 pr-3 text-right">Avg buy</th>
                  <th className="py-2 pr-3 text-right">Invested</th>
                  <th className="py-2 pr-3 text-right">Value</th>
                  <th className="py-2 pr-3 text-right">P/L</th>
                  <th className="py-2 text-right">Return</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {bySymbol.map((b) => (
                  <tr key={b.symbol}>
                    <td className="py-2 pr-3 font-semibold">{b.symbol}</td>
                    <td className="py-2 pr-3 text-right">{b.qty}</td>
                    <td className="py-2 pr-3 text-right">₹{inr(b.avg)}</td>
                    <td className="py-2 pr-3 text-right">₹{inr(b.invested)}</td>
                    <td className="py-2 pr-3 text-right">{b.priced ? `₹${inr(b.value)}` : "No price"}</td>
                    <td className={`py-2 pr-3 text-right ${!b.priced ? "text-slate-400" : b.pl >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                      {b.priced ? `${b.pl >= 0 ? "+" : ""}₹${inr(b.pl)}` : "—"}
                    </td>
                    <td className="py-2 text-right">{b.priced ? pct(b.ret) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data && !data.dataComplete && (
            <p className="mt-3 text-xs text-amber-600">
              No price available for {data.unpricedSymbols.join(", ")}. Total invested includes all holdings; value, P/L and return use priced holdings only.
            </p>
          )}
          <p className="mt-3 text-xs text-slate-500">
            Realised P/L, dividends and charges are shown as “Not recorded” until sell transactions are tracked.
          </p>
        </>
      )}
    </section>
  );
}
