import MeasuredChart from "../components/MeasuredChart";
import AgentHelp from "../components/AgentHelp";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch, pid } from "../lib/api";
import { useAuth } from "../context/auth-context";
import PortfolioCalendar from "../components/PortfolioCalendar";
import AllocationDonut from "../components/ui/AllocationDonut";

type HoldingAnalytics = {
  symbol: string;
  quantity: number;
  averagePrice: number;
  currentPrice: number | null;
  invested: number;
  currentValue: number | null;
  profitLoss: number | null;
  returnPercentage: number | null;
};

type Analytics = {
  portfolioId: number;
  holdingsCount: number;
  totalInvested: number;
  totalCurrentValue: number;
  totalProfitLoss: number;
  returnPercentage: number;
  dataComplete?: boolean;
  unpricedSymbols?: string[];
  priceSource?: string | null;
  pricesAsOf?: string | null;
  holdings: HoldingAnalytics[];
};

type Concentration = {
  symbol: string;
  currentValue: number;
  percentage: number;
};

type RiskData = {
  portfolioId: number;
  riskLevel: string;
  diversification: number;
  totalCurrentValue: number;
  concentration: Concentration[];
  riskFlags: string[];
};

type Recommendation = {
  type: string;
  title: string;
  message: string;
};

type RecommendationData = {
  portfolioId: number;
  riskLevel: string;
  summary: string;
  recommendations: Recommendation[];
};

type Holding = {
  id: number;
  portfolio_id: number;
  symbol: string;
  quantity: string;
  average_price: string;
  created_at: string;
};

type PerformanceRange = "1M" | "3M" | "6M" | "1Y";

type PortfolioHistoryPoint = {
  date: string;
  value: number;
  returnPercentage: number;
};

type PortfolioHistoryResponse = {
  history?: { date: string; close: number }[];
};

function formatCurrency(value: number | null | undefined) {
  if (value === null || value === undefined) {
    return "—";
  }

  return `₹${value.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

function formatPercent(value: number | null | undefined) {
  if (value === null || value === undefined) {
    return "—";
  }

  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function Dashboard() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = session?.user.name.split(" ")[0] ?? "";

  const [analytics, setAnalytics] =
    useState<Analytics | null>(null);

  const [risk, setRisk] =
    useState<RiskData | null>(null);

  const [recommendations, setRecommendations] =
    useState<RecommendationData | null>(null);

  const [holdings, setHoldings] =
    useState<Holding[]>([]);

  const [performanceRange, setPerformanceRange] =
    useState<PerformanceRange>("1M");

  const [portfolioHistory, setPortfolioHistory] =
    useState<PortfolioHistoryPoint[]>([]);

  const [performanceLoading, setPerformanceLoading] =
    useState(false);

  const [performanceError, setPerformanceError] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [errorMessage, setErrorMessage] =
    useState("");

  const fetchAnalytics = async () => {
    try {
      const response = await apiFetch(`/api/analytics/${pid()}`);

      if (!response.ok) {
        throw new Error("Failed to fetch analytics");
      }

      const data: Analytics =
        await response.json();

      setAnalytics(data);
    } catch (error) {
      console.error(
        "Failed to fetch analytics:",
        error
      );
    }
  };

  const fetchRisk = async () => {
    try {
      const response = await apiFetch(`/api/risk/${pid()}`);

      if (!response.ok) {
        throw new Error("Failed to fetch risk");
      }

      const data: RiskData =
        await response.json();

      setRisk(data);
    } catch (error) {
      console.error(
        "Failed to fetch risk:",
        error
      );
    }
  };

  const fetchRecommendations = async () => {
    try {
      const response = await apiFetch(`/api/recommendations/${pid()}`);

      if (!response.ok) {
        throw new Error(
          "Failed to fetch recommendations"
        );
      }

      const data: RecommendationData =
        await response.json();

      setRecommendations(data);
    } catch (error) {
      console.error(
        "Failed to fetch recommendations:",
        error
      );
    }
  };

  const fetchHoldings = async () => {
    try {
      const response = await apiFetch(`/api/holdings/${pid()}`);

      if (!response.ok) {
        throw new Error(
          "Failed to fetch holdings"
        );
      }

      const data: Holding[] =
        await response.json();

      setHoldings(data);
    } catch (error) {
      console.error(
        "Failed to fetch holdings:",
        error
      );
    }
  };

  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);

      try {
        await Promise.allSettled([
          fetchAnalytics(),
          fetchRisk(),
          fetchRecommendations(),
          fetchHoldings(),
        ]);
      } finally {
        // Always leave the loading screen, even if a request failed or timed out.
        setLoading(false);
      }
    };

    loadDashboard();

    // Refresh portfolio value regularly so live prices keep updating.
    const timer = window.setInterval(() => {
      void fetchAnalytics();
    }, 60_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconstruct a historical value series using the current quantities
  // and the existing market-history endpoint. This is not a trade-level
  // backtest: it assumes today's holdings were held throughout the range.
  useEffect(() => {
    let cancelled = false;

    const loadPortfolioHistory = async () => {
      if (holdings.length === 0) {
        setPortfolioHistory([]);
        setPerformanceError("");
        setPerformanceLoading(false);
        return;
      }

      setPerformanceLoading(true);
      setPerformanceError("");

      try {
        const histories = await Promise.all(
          holdings.map(async (holding) => {
            const stockSymbol = holding.symbol.toUpperCase();
            const response = await apiFetch(`/api/market/${encodeURIComponent(stockSymbol)}/history?range=${performanceRange}`
            );

            if (!response.ok) {
              throw new Error(`Historical data unavailable for ${stockSymbol}.`);
            }

            const data: PortfolioHistoryResponse = await response.json();
            const priceByDate = new Map<string, number>();

            for (const point of data.history ?? []) {
              const close = Number(point.close);
              const date = String(point.date).slice(0, 10);
              if (Number.isFinite(close) && close > 0 && date) {
                priceByDate.set(date, close);
              }
            }

            if (priceByDate.size < 3) {
              throw new Error(`Insufficient historical data for ${stockSymbol}.`);
            }

            return {
              symbol: stockSymbol,
              quantity: Number(holding.quantity),
              prices: priceByDate,
            };
          })
        );

        // Use only dates available for every holding so portfolio values
        // are compared on a consistent set of trading days.
        const commonDates = [...histories[0].prices.keys()]
          .filter((date) => histories.every((item) => item.prices.has(date)))
          .sort();

        if (commonDates.length < 3) {
          throw new Error("Not enough common trading dates across your holdings to calculate portfolio performance.");
        }

        const rawHistory = commonDates.map((date) => ({
          date,
          value: histories.reduce(
            (total, item) => total + item.quantity * (item.prices.get(date) ?? 0),
            0
          ),
        }));

        const firstValue = rawHistory[0].value;
        if (!(firstValue > 0)) {
          throw new Error("Unable to calculate portfolio value from historical prices.");
        }

        const calculatedHistory = rawHistory.map((point) => ({
          ...point,
          returnPercentage: ((point.value - firstValue) / firstValue) * 100,
        }));

        if (!cancelled) setPortfolioHistory(calculatedHistory);
      } catch (error) {
        if (!cancelled) {
          setPortfolioHistory([]);
          setPerformanceError(
            error instanceof Error
              ? error.message
              : "Unable to calculate historical portfolio performance."
          );
        }
      } finally {
        if (!cancelled) setPerformanceLoading(false);
      }
    };

    loadPortfolioHistory();
    return () => {
      cancelled = true;
    };
  }, [holdings, performanceRange]);

  const validHoldings =
    analytics?.holdings.filter(
      (holding) =>
        holding.currentValue !== null &&
        holding.profitLoss !== null
    ) ?? [];

  const bestPerformer =
    validHoldings.length > 0
      ? [...validHoldings].sort(
          (a, b) =>
            (b.returnPercentage ?? 0) -
            (a.returnPercentage ?? 0)
        )[0]
      : null;

  const worstPerformer =
    validHoldings.length > 1
      ? [...validHoldings].filter(h=>h.symbol!==bestPerformer?.symbol).sort(
          (a, b) =>
            (a.returnPercentage ?? 0) -
            (b.returnPercentage ?? 0)
        )[0]
      : null;

  const portfolioReturn =
    analytics?.returnPercentage ?? 0;

  const portfolioPositive =
    portfolioReturn >= 0;

  const riskTone =
    risk?.riskLevel === "HIGH"
      ? "red"
      : risk?.riskLevel === "MEDIUM"
      ? "amber"
      : "green";

  const topHolding =
    risk?.concentration?.length
      ? [...risk.concentration].sort(
          (a, b) =>
            b.percentage - a.percentage
        )[0]
      : null;

  const portfolioPerformance = useMemo(() => {
    if (portfolioHistory.length < 3) return null;

    const dailyReturns = portfolioHistory.slice(1).map((point, index) => {
      const previous = portfolioHistory[index].value;
      return previous > 0 ? ((point.value - previous) / previous) * 100 : 0;
    });

    const mean = dailyReturns.reduce((sum, value) => sum + value, 0) / dailyReturns.length;
    const variance = dailyReturns.length > 1
      ? dailyReturns.reduce((sum, value) => sum + Math.pow(value - mean, 2), 0) / (dailyReturns.length - 1)
      : 0;
    const volatility = dailyReturns.length > 1
      ? Math.sqrt(variance) * Math.sqrt(252)
      : null;

    let peak = 0;
    let maxDrawdown = 0;
    for (const point of portfolioHistory) {
      peak = Math.max(peak, point.value);
      if (peak > 0) maxDrawdown = Math.min(maxDrawdown, ((point.value - peak) / peak) * 100);
    }

    return {
      annualizedVolatility: volatility,
      maxDrawdown,
      observations: portfolioHistory.length,
      riskLevel: volatility === null ? "INSUFFICIENT DATA" : volatility < 20 ? "LOW" : volatility < 35 ? "MODERATE" : "HIGH",
      periodReturn: portfolioHistory[portfolioHistory.length - 1].returnPercentage,
    };
  }, [portfolioHistory]);



  if (loading) {
    return (
      <div className="min-h-[calc(100vh-80px)] bg-slate-50 px-6 py-10 dark:bg-slate-950">
        <div className="mx-auto max-w-7xl">
          <div className="animate-pulse space-y-6">
            <div className="h-10 w-64 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-5 w-96 rounded-lg bg-slate-200 dark:bg-slate-800" />

            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="h-36 rounded-2xl bg-slate-200 dark:bg-slate-800"
                />
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="h-80 rounded-2xl bg-slate-200 dark:bg-slate-800 lg:col-span-2" />
              <div className="h-80 rounded-2xl bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fp-workspace fp-home">
     <div className="fp-page-heading"><div><span className="fp-overline">Your financial dashboard</span><h1>{greeting}, {firstName || "investor"}.</h1><p>Here's your portfolio and what to explore next.</p></div><button className="fp-action" onClick={()=>navigate('/stocks')}>Manage holdings →</button></div>
     {errorMessage&&<div role="alert" className="fp-warning">{errorMessage}<button onClick={()=>setErrorMessage("")}>Dismiss</button></div>}
     {analytics?.dataComplete===false&&analytics.holdingsCount>0&&<div className="fp-warning">Missing quotes: {analytics.unpricedSymbols?.join(', ')}. Value, profit and return cover priced holdings only; invested includes all holdings.</div>}
     <div className="fp-home-top">
       <section className="fp-value-card"><div className="fp-value-top"><span>{analytics?.dataComplete===false?'Priced holdings value':'Portfolio value'}</span><AgentHelp term="Explain Portfolio Value"/></div><strong>{formatCurrency(analytics?.totalCurrentValue)}</strong><div className="fp-value-pair"><div><small>Total invested</small><b>{formatCurrency(analytics?.totalInvested)}</b></div><div><small>Overall P/L</small><b>{formatCurrency(analytics?.totalProfitLoss)}</b><span className={portfolioPositive?'fp-positive':'fp-negative'}>{analytics?formatPercent(portfolioReturn):'—'}</span></div></div><small className="fp-quote-note">{analytics?.priceSource||'Quote source unavailable'}{analytics?.pricesAsOf?' · '+new Date(analytics.pricesAsOf).toLocaleString():''}</small></section>
       <section className="fp-panel fp-overview-card"><div className="fp-card-head"><h2>Portfolio health</h2><AgentHelp term="Explain concentration risk"/></div><div className={'fp-risk-badge '+riskTone}>{risk?.riskLevel||'Unknown'} concentration risk</div><p className="fp-hero-number">{risk?.diversification??analytics?.holdingsCount??0}<small> stocks tracked</small></p>{risk?.concentration?.length?<><div className="fp-mini-allocation">{risk.concentration.map((c,i)=><span key={c.symbol} title={c.symbol+' '+c.percentage.toFixed(1)+'%'} style={{width:c.percentage+'%',background:['#514fd8','#24a8a0','#ffb15f','#e1789e','#8d7be7'][i%5]}}/>)}</div><p className="fp-muted">Largest exposure: <b>{topHolding?.symbol} {topHolding?.percentage.toFixed(1)}%</b></p></>:<p className="fp-muted">Allocation unavailable</p>}<button className="fp-text-action" onClick={()=>document.getElementById('allocation')?.scrollIntoView({behavior:'smooth'})}>View risk breakdown ↓</button></section>
       <section className="fp-panel fp-learning-card"><div className="fp-card-head"><h2>Learn by doing</h2><span className="fp-learn-icon">✦</span></div><h3>What happens when markets shock?</h3><p>Make investment choices during fictional market crises.</p><button className="fp-action" onClick={()=>navigate('/time-machine')}>Play Time Machine →</button></section>
     </div>
     <div className="fp-home-grid">
       <section className="fp-panel fp-performance"><div className="fp-card-head"><div><h2>Portfolio performance</h2><p className="fp-muted">Historical value based on today's quantities</p></div><div className="fp-range">{(['1M','3M','6M','1Y'] as PerformanceRange[]).map(r=><button key={r} disabled={performanceLoading} aria-pressed={r===performanceRange} onClick={()=>setPerformanceRange(r)}>{r}</button>)}</div></div>
        {performanceLoading?<p className="fp-muted py-8">Loading historical data…</p>:performanceError?<p className="fp-warning">{performanceError}</p>:portfolioPerformance?<><div className="fp-period"><strong className={portfolioPerformance.periodReturn>=0?'text-emerald-600':'text-rose-500'}>{formatPercent(portfolioPerformance.periodReturn)}</strong><span>{performanceRange} return · {portfolioPerformance.observations} common days</span></div><MeasuredChart points={portfolioHistory.map(p=>({date:p.date,value:p.value}))}/><div className="fp-chart-stats"><div><span>Volatility <AgentHelp term="Explain annualized volatility"/></span><strong>{portfolioPerformance.annualizedVolatility?.toFixed(2)??'—'}%</strong></div><div><span>Max drawdown <AgentHelp term="Explain maximum drawdown"/></span><strong>{formatPercent(portfolioPerformance.maxDrawdown)}</strong></div><div><span>Historical risk</span><strong>{portfolioPerformance.riskLevel}</strong></div></div></>:<p className="fp-muted py-8">Add a holding with enough historical data to see this chart.</p>}
        <details className="fp-method"><summary>How this is calculated</summary>Uses current share quantities and common historical closing dates, not actual historic transactions or cash flows. Volatility &lt;20% low, 20–35% moderate, ≥35% high. Not a forecast.</details>
       </section>
       <div className="fp-calendar-slot"><PortfolioCalendar/></div>
       <section className="fp-panel" id="allocation"><div className="fp-card-head"><h2>Where your money is</h2><button className="fp-text-action" onClick={()=>navigate('/stocks')}>My stocks →</button></div>{risk?.concentration?.length?<AllocationDonut items={risk.concentration}/>:<p className="fp-muted">Allocation unavailable.</p>}{risk?.riskFlags?.map(flag=><p className="fp-warning mt-2" key={flag}>{flag}</p>)}<p className="fp-muted mt-3">Concentration measures exposure to individual stocks, unlike historical volatility.</p></section>
       <section className="fp-panel"><div className="fp-card-head"><h2>Holding highlights</h2></div><div className="fp-movers">{[["Best performer",bestPerformer],["Lowest return",worstPerformer]].map(([label,holding])=>{const h=holding as HoldingAnalytics|null;return <div key={String(label)}><small>{String(label)}</small><strong>{h?.symbol||'—'}</strong><b className={(h?.returnPercentage??0)>=0?'text-emerald-600':'text-rose-500'}>{formatPercent(h?.returnPercentage)}</b><span>{formatCurrency(h?.profitLoss)} P/L</span></div>})}</div><div className="fp-invested-bars">{[['Invested',analytics?.totalInvested||0],['Current',analytics?.totalCurrentValue||0]].map(([label,value],i)=><div key={String(label)}><span>{label} <b>{analytics?formatCurrency(Number(value)):'—'}</b></span><div><i style={{width:Math.max(0,Number(value))/Math.max(1,analytics?.totalInvested||0,analytics?.totalCurrentValue||0)*100+'%',background:i?'#21a69b':'#817ae7'}}/></div></div>)}</div></section>
       <section className="fp-panel fp-mentor"><div className="fp-card-head"><h2>Your portfolio mentor</h2><button className="fp-action" onClick={()=>window.dispatchEvent(new Event('finpilot:open-chat'))}>Ask FinPilot</button></div><p>{recommendations?.summary||'Add your holdings for personalized insights.'}</p>{recommendations?.recommendations?.slice(0,2).map(r=><div className="fp-mentor-note" key={r.title}><b>{r.title}</b><p>{r.message}</p></div>)}</section>
     </div>
     <div className="fp-quick-links">{[['↗','Intelligence','Understand a price move','/intelligence'],['◎','Explore','Find stocks and create alerts','/explore'],['⇄','Compare','Find differences between stocks','/compare'],['⟷','What-if','Test hypothetical market shocks','/simulator']].map(([icon,title,desc,path])=><button key={path} onClick={()=>navigate(path)}><span>{icon}</span><div><b>{title}</b><small>{desc}</small></div><i>→</i></button>)}</div>
    </div>
  );
}
export default Dashboard;
