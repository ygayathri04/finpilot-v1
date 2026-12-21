import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Wallet,
} from "lucide-react";
import { apiFetch, pid } from "../lib/api";
import AgentHelp from "../components/AgentHelp";
import PageHero, { heroSecondary } from "../components/ui/PageHero";
import { FlaskConical as HeroFlask } from "lucide-react";

type Holding = {
  symbol: string;
  quantity: number;
  average_price?: number;
};

type RiskStock = {
  symbol: string;
  quantity: number;
  currentPrice: number | null;
  currentValue: number;
};

type RiskResponse = {
  riskLevel?: string;
  totalCurrentValue?: number;
  stocks?: RiskStock[];
  riskFlags?: string[];
};

type ScenarioMode = "market" | "stock" | "custom" | "cash";

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);

function Metric({ label, value, detail, positive }: { label: string; value: string; detail?: string; positive?: boolean }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
      {detail && (
        <p className={`mt-1 text-sm ${positive === undefined ? "text-slate-500 dark:text-slate-400" : positive ? "text-emerald-600" : "text-rose-500"}`}>
          {detail}
        </p>
      )}
    </div>
  );
}

function Simulator() {
  const [risk, setRisk] = useState<RiskResponse | null>(null);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [mode, setMode] = useState<ScenarioMode>("market");
  const [custom,setCustom]=useState<Record<string,number>>({});
  const [shock, setShock] = useState(-10);
  const [selectedStock, setSelectedStock] = useState("");
  const [cashAmount, setCashAmount] = useState(10000);
  const [cashAction, setCashAction] = useState<"add" | "withdraw">("add");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadPortfolio = async (refresh = false) => {
    try {
      refresh ? setRefreshing(true) : setLoading(true);
      setError("");
      const [riskResponse, holdingsResponse] = await Promise.all([
        apiFetch(`/api/risk/${pid()}`),
        apiFetch(`/api/holdings/${pid()}`),
      ]);
      if (!riskResponse.ok) throw new Error("Unable to load portfolio valuation.");
      if (!holdingsResponse.ok) throw new Error("Unable to load portfolio holdings.");
      const riskData: RiskResponse = await riskResponse.json();
      const holdingsData: Holding[] = await holdingsResponse.json();
      setRisk(riskData);
      setHoldings(Array.isArray(holdingsData) ? holdingsData : []);
      if (!selectedStock && riskData.stocks?.length) setSelectedStock(riskData.stocks[0].symbol);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load portfolio data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadPortfolio();
    // Load once on page entry; refresh is user controlled.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const baseValue = Number(risk?.totalCurrentValue || 0);
  const stockRows = risk?.stocks || [];
  const allPricesAvailable = stockRows.length > 0 && stockRows.every((s) => s.currentPrice != null && Number.isFinite(Number(s.currentValue)));
  const investedValue = holdings.reduce((sum, h) => sum + Number(h.quantity) * Number(h.average_price || 0), 0);

  const result = useMemo(() => {
    const rows = stockRows.map((stock) => {
      const original = Number(stock.currentValue || 0);
      let changePercent = 0;
      if (mode === "market") changePercent = shock;
      if(mode==="custom")changePercent=custom[stock.symbol]??0;
      if (mode === "stock" && stock.symbol === selectedStock) changePercent = shock;
      const impact = original * (changePercent / 100);
      return { ...stock, original, changePercent, impact, projected: original + impact };
    });
    const stockValue = rows.reduce((sum, row) => sum + row.projected, 0);
    const cashDelta = mode === "cash" ? (cashAction === "add" ? cashAmount : -Math.min(cashAmount,baseValue)) : 0;
    const projected = stockValue + cashDelta;
    const baseline = baseValue;
    return {
      rows,
      projected,
      impact: projected - baseline,
      impactPercent: baseline > 0 ? ((projected - baseline) / baseline) * 100 : 0,
      cashDelta,
    };
  }, [stockRows, mode, shock, selectedStock, cashAmount, cashAction, baseValue,custom]);

  const setPreset = (value: number) => setShock(value);
  const largestImpact=[...result.rows].sort((a,b)=>Math.abs(b.impact)-Math.abs(a.impact))[0];
  const hasData = baseValue > 0 && stockRows.length > 0 && allPricesAvailable;

  if (loading) {
    return <div className="min-h-screen bg-slate-50 p-8 dark:bg-slate-950"><div className="mx-auto max-w-6xl animate-pulse rounded-2xl bg-white p-10 dark:bg-slate-900">Loading your portfolio for simulation...</div></div>;
  }

  return (
    <div className="fp-workspace fp-simulator">
      <div className="mx-auto max-w-7xl space-y-5">
        <PageHero
          eyebrow="FinPilot / Decision Lab"
          title="What-If Simulator"
          subtitle="Stress-test your actual portfolio, explore hypothetical market moves and see how each holding affects the outcome."
          icon={HeroFlask}
          accent="violet"
        >
          <button
            onClick={() => void loadPortfolio(true)}
            disabled={refreshing}
            className={`${heroSecondary} inline-flex items-center justify-center gap-2 disabled:opacity-50`}
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} /> Refresh portfolio
          </button>
        </PageHero>

        {error && <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">{error}</div>}

        {!hasData ? (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950/30">
            <div className="flex items-start gap-3"><ShieldAlert className="mt-0.5 text-amber-600"/><div><h2 className="font-semibold">Portfolio valuation unavailable</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">The simulator needs a current market price for every holding. Some quotes are missing, so a reliable portfolio-wide result cannot be calculated. Refresh later or check the market-data connection. No missing prices are treated as zero.</p></div></div>
            {holdings.length > 0 && <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">Found {holdings.length} holding records. Current invested amount from recorded average prices: <strong>{money(investedValue)}</strong>.</p>}
          </div>
        ) : (
          <>
            <div className="fp-lab-metrics grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Metric label="Current portfolio value" value={money(baseValue)} detail="Based on latest available quotes" />
              <Metric label="Scenario portfolio value" value={money(result.projected)} detail="Hypothetical result, not a forecast" />
              <Metric label="Scenario change" value={`${result.impact >= 0 ? "+" : "−"}${money(Math.abs(result.impact))}`} detail={`${result.impactPercent >= 0 ? "+" : ""}${result.impactPercent.toFixed(2)}% vs current value (cash flows are not returns)`} positive={result.impact >= 0} />
              <Metric label="Holdings included" value={`${stockRows.length}`} detail={`Portfolio risk label: ${risk?.riskLevel || "Unavailable"}`} />
            </div>

            <div className="fp-lab-grid grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
                <div className="flex items-center gap-2"><Calculator className="text-indigo-600" size={20}/><h2 className="text-lg font-bold">Build a scenario</h2></div>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Set one or several price changes to see the mathematical impact.</p>

                <div className="fp-lab-tabs mt-5 grid grid-cols-2 gap-2">
                  {(["market", "stock", "custom", "cash"] as ScenarioMode[]).map((item) => (
                    <button key={item} onClick={() => setMode(item)} className={`rounded-xl px-3 py-3 text-sm font-semibold capitalize transition ${mode === item ? "bg-indigo-600 text-white shadow" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"}`}>{item === "market" ? "Market move" : item === "stock" ? "One stock" : item==="custom"?"Multi-stock":"Cash change"}</button>
                  ))}
                </div>

                {mode==="custom"?<div className="mt-4 space-y-4">{stockRows.map(s=><label key={s.symbol} className="block text-sm font-semibold">{s.symbol} <span className="float-right">{custom[s.symbol]??0}%</span><input type="range" min="-50" max="50" value={custom[s.symbol]??0} onChange={e=>setCustom(prev=>({...prev,[s.symbol]:Number(e.target.value)}))} className="block w-full accent-indigo-600"/></label>)}<button className="text-indigo-500 text-sm" onClick={()=>setCustom({})}>Reset all shocks</button></div>:mode !== "cash" ? (
                  <div className="mt-6 space-y-5">
                    {mode === "stock" && <label className="block text-sm font-medium">Choose a holding<select value={selectedStock} onChange={(e) => setSelectedStock(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-800">{stockRows.map((s) => <option key={s.symbol} value={s.symbol}>{s.symbol}</option>)}</select></label>}
                    <div className="flex items-end justify-between"><label htmlFor="shock" className="text-sm font-medium">Hypothetical price change</label><span className={`text-2xl font-bold tabular-nums ${shock < 0 ? "text-rose-500" : shock > 0 ? "text-emerald-600" : ""}`}>{shock > 0 ? "+" : ""}{shock}%</span></div>
                    <input id="shock" type="range" min="-50" max="50" step="1" value={shock} onChange={(e) => setShock(Number(e.target.value))} className="w-full accent-indigo-600" />
                    <div className="flex justify-between text-xs text-slate-500"><span>−50%</span><span>0%</span><span>+50%</span></div>
                    <div className="grid grid-cols-4 gap-2">{[-20, -10, 0, 10].map((v) => <button key={v} onClick={() => setPreset(v)} className={`rounded-lg border px-2 py-2 text-sm font-semibold ${shock === v ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300" : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"}`}>{v > 0 ? "+" : ""}{v}%</button>)}</div>
                    <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">{mode === "market" ? `Assumption: every holding changes by ${shock}%.` : `Assumption: only ${selectedStock} changes by ${shock}%; all other holdings remain unchanged.`}</p>
                  </div>
                ) : (
                  <div className="mt-6 space-y-5">
                    <div className="grid grid-cols-2 gap-2"><button onClick={() => setCashAction("add")} className={`rounded-xl px-3 py-3 text-sm font-semibold ${cashAction === "add" ? "bg-emerald-600 text-white" : "bg-slate-100 dark:bg-slate-800"}`}>Add cash</button><button onClick={() => setCashAction("withdraw")} className={`rounded-xl px-3 py-3 text-sm font-semibold ${cashAction === "withdraw" ? "bg-rose-600 text-white" : "bg-slate-100 dark:bg-slate-800"}`}>Withdraw cash</button></div>
                    <label className="block text-sm font-medium">Amount (₹)<input type="number" min="0" step="1000" value={cashAmount} onChange={(e) => setCashAmount(Math.max(0, Number(e.target.value)))} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 dark:border-slate-700 dark:bg-slate-800" /></label>
                    <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">This adjusts the portfolio total as a cash-flow scenario. It does not assume that the cash is invested in any stock or earn a return.</p>
                  </div>
                )}
                <div className="mt-6 flex items-center gap-2 text-xs text-slate-500"><Sparkles size={14}/> Calculations update instantly. Nothing is saved or traded.</div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
                <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><Activity className="text-indigo-600" size={20}/><h2 className="text-lg font-bold">Scenario breakdown</h2></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">Illustrative</span></div>
                <div className="mt-6 space-y-5">
                  <div><div className="flex justify-between text-sm"><span className="text-slate-500">Current value</span><strong>{money(baseValue)}</strong></div><div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-slate-400" style={{width:Math.max(0,baseValue/Math.max(baseValue,result.projected)*100)+"%"}}/></div></div>
                  <div><div className="flex justify-between text-sm"><span className="text-slate-500">Scenario value</span><strong>{money(result.projected)}</strong></div><div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className={`h-full rounded-full ${result.impact >= 0 ? "bg-emerald-500" : "bg-rose-500"}`} style={{ width: `${Math.max(0, Math.min(100, baseValue ? (result.projected / Math.max(baseValue, result.projected) * 100) : 0))}%` }}/></div></div>
                  <div className={`rounded-2xl p-4 ${result.impact >= 0 ? "bg-emerald-50 dark:bg-emerald-950/30" : "bg-rose-50 dark:bg-rose-950/30"}`}><div className="flex items-center gap-2">{result.impact >= 0 ? <ArrowUpRight className="text-emerald-600"/> : <ArrowDownRight className="text-rose-500"/>}<span className="text-sm font-semibold">{mode==="cash"?"Cash flow":result.impact >= 0 ? "Potential increase" : "Potential decrease"}</span></div><p className={`mt-2 text-3xl font-bold ${result.impact >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>{result.impact >= 0 ? "+" : "−"}{money(Math.abs(result.impact))}</p><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{Math.abs(result.impactPercent).toFixed(2)}% change compared with current portfolio value.</p></div>
                </div>
                <div className="mt-5 rounded-xl border p-3 text-sm"><strong>Explain this scenario (calculated) <AgentHelp agent="simulator" term="Explain the scenario and its largest risk drivers in beginner-friendly language" context={{mode,baseValue,result}}/></strong><p>Net impact: {money(result.impact)}. {mode === "cash" ? "Cash changes the total directly, not stock prices." : "Each affected holding contributes its starting value multiplied by its selected percentage change."} {mode !== "cash" && largestImpact && `${largestImpact.symbol} makes up ${(largestImpact.original/baseValue*100).toFixed(1)}% of this portfolio. A ${largestImpact.changePercent}% change in it produces ${money(largestImpact.impact)} of the total change.`} This is not a forecast.</p></div>
                <div className="mt-6"><h3 className="mb-3 text-sm font-bold">Impact by holding</h3><div className="overflow-x-auto"><table className="w-full min-w-[440px] text-left text-sm"><thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-700"><tr><th className="py-3 pr-3">Stock</th><th className="py-3 pr-3 text-right">Current</th><th className="py-3 pr-3 text-right">Change</th><th className="py-3 text-right">Scenario</th></tr></thead><tbody>{result.rows.map((row) => <tr key={row.symbol} className="border-b border-slate-100 last:border-0 dark:border-slate-800"><td className="py-3 pr-3 font-semibold">{row.symbol}</td><td className="py-3 pr-3 text-right tabular-nums">{money(row.original)}</td><td className={`py-3 pr-3 text-right tabular-nums ${row.impact < 0 ? "text-rose-500" : row.impact > 0 ? "text-emerald-600" : "text-slate-500"}`}>{row.changePercent > 0 ? "+" : ""}{row.changePercent}%</td><td className="py-3 text-right font-semibold tabular-nums">{money(row.projected)}</td></tr>)}</tbody></table></div></div>
              </section>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center gap-2"><Wallet className="text-indigo-600" size={18}/><h3 className="font-bold">How to read this simulation</h3></div><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">The simulator applies your selected percentage change to current holding values. A market scenario applies the same percentage to every holding; a single-stock scenario changes only the selected company. Cash scenarios add or subtract cash without changing stock prices.</p></div>
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-900 dark:bg-amber-950/25"><div className="flex items-center gap-2"><ShieldAlert className="text-amber-600" size={18}/><h3 className="font-bold">Important limitation</h3></div><p className="mt-2 text-sm leading-6 text-slate-700 dark:text-slate-300">This is a mathematical what-if exercise, not a prediction. It assumes the selected percentage movement occurs uniformly and ignores taxes, brokerage, liquidity, dividends and interactions between stocks. Market quotes may be delayed.</p></div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default Simulator;
