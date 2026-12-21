import { useMemo, useState } from "react";
import { apiFetch } from "../lib/api";
import AgentHelp from "../components/AgentHelp";
import PageHero from "../components/ui/PageHero";
import { Scale as HeroScale } from "lucide-react";

type Range = "1M" | "3M" | "6M" | "1Y";

type Quote = {
  symbol: string;
  price: number | null;
  previousClose: number | null;
  currency: string;
  exchange: string;
  marketState?: string | null;
  industryInfo?: {
    industry?: string;
    sector?: string;
    basicIndustry?: string;
  } | null;
};

type HistoryPoint = {
  date: string;
  close: number;
};

type StockResult = {
  quote: Quote;
  history: HistoryPoint[];
  periodReturn: number;
};

type DailyExtreme = {
  date: string;
  return: number;
};

type StockAnalysis = {
  symbol: string;
  observations: number;
  firstPrice: number;
  lastPrice: number;
  periodReturn: number;
  averageDailyReturn: number;
  annualizedVolatility: number | null;
  maxDrawdown: number;
  bestDay: DailyExtreme;
  worstDay: DailyExtreme;
  riskClassification: "LOW" | "MODERATE" | "HIGH" | "INSUFFICIENT_DATA";
};

type PerformanceComparison = {
  analysis: StockAnalysis[];
  insights: {
    bestPerformer: string | null;
    lowestPerformer: string | null;
    leastVolatile: string | null;
    bestPerformers: string[];
    lowestPerformers: string[];
    leastVolatileStocks: string[];
    hasReturnTie: boolean;
    hasVolatilityTie: boolean;
    returnDifference: number;
  };
  methodology: {
    volatility: string;
    drawdown: string;
    riskClassification: string;
    limitation: string;
  };
};

const API = "/api/market";
const PERFORMANCE_API = "/api/performance/compare";
const COLORS = ["#2563eb", "#16a34a", "#d97706"];
const RANGES: Range[] = ["1M", "3M", "6M", "1Y"];

const formatPrice = (value: number | null, currency = "INR") => {
  if (value === null || !Number.isFinite(value)) return "Unavailable";

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
};

const formatPercent = (value: number | null) => {
  if (value === null || !Number.isFinite(value)) return "Unavailable";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`;
};

const getIndustry = (info: Quote["industryInfo"]) => {
  return (
    info?.basicIndustry ||
    info?.industry ||
    info?.sector ||
    "Unavailable"
  );
};

function Compare() {
  const [chartIndex,setChartIndex]=useState<number|null>(null);
  const [symbols, setSymbols] = useState(["TCS", "INFY"]);
  const [results, setResults] = useState<StockResult[]>([]);
  const [performance, setPerformance] = useState<PerformanceComparison | null>(null);
  const [range, setRange] = useState<Range>("1M");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasCompared, setHasCompared] = useState(false);

  const updateSymbol = (index: number, value: string) => {
    setSymbols((current) =>
      current.map((symbol, i) =>
        i === index ? value.toUpperCase() : symbol
      )
    );
  };

  const addStock = () => {
    if (symbols.length < 3) {
      setSymbols((current) => [...current, ""]);
    }
  };

  const removeStock = (index: number) => {
    setSymbols((current) =>
      current.filter((_, i) => i !== index)
    );
  };

  const compareStocks = async (selectedRange: Range = range) => {
    const cleanSymbols = symbols
      .map((symbol) => symbol.trim().toUpperCase())
      .filter(Boolean);

    if (cleanSymbols.length < 2) {
      setError("Enter at least two stock symbols.");
      return;
    }

    if (new Set(cleanSymbols).size !== cleanSymbols.length) {
      setError("Please enter different stock symbols.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      let data = await Promise.all(
        cleanSymbols.map(async (symbol) => {
          const [quoteResponse, historyResponse] = await Promise.all([
            apiFetch(`${API}/${encodeURIComponent(symbol)}?industry=1`),
            apiFetch(
              `${API}/${encodeURIComponent(symbol)}/history?range=${selectedRange}`
            ),
          ]);

          if (!quoteResponse.ok) {
            throw new Error(`Could not load quote for ${symbol}.`);
          }

          if (!historyResponse.ok) {
            throw new Error(
              `Could not load historical data for ${symbol}.`
            );
          }

          const quote: Quote = await quoteResponse.json();
          const historyData = await historyResponse.json();
          const history: HistoryPoint[] = (Array.isArray(historyData.history)?historyData.history:[]).filter((h:HistoryPoint)=>h.date&&Number.isFinite(h.close)&&h.close>0).sort((a:HistoryPoint,b:HistoryPoint)=>a.date.localeCompare(b.date));

          if (history.length < 3) {
            throw new Error(`At least 3 historical data points are required for ${symbol}.`);
          }

          const firstPrice = history[0].close;
          const lastPrice = history[history.length - 1].close;

          if (firstPrice <= 0) {
            throw new Error(`Invalid historical prices for ${symbol}.`);
          }

          const periodReturn =
            ((lastPrice - firstPrice) / firstPrice) * 100;

          return { quote, history, periodReturn };
        })
      );

      const common = data[0].history.map(p=>p.date).filter(d=>data.every(stock=>stock.history.some(p=>p.date===d)));
      if(common.length<3)throw new Error("Not enough common trading dates for a fair comparison.");
      const dates=new Set(common);
      data=data.map(stock=>{const history=stock.history.filter(p=>dates.has(p.date));return {...stock,history,periodReturn:(history[history.length-1].close/history[0].close-1)*100};});
      // Reuse the history already fetched for the chart; no duplicate market-data request.
      const performanceResponse = await apiFetch(PERFORMANCE_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stocks: data.map((stock) => ({
            symbol: stock.quote.symbol,
            history: stock.history,
          })),
        }),
      });

      if (!performanceResponse.ok) {
        const errorData = await performanceResponse.json().catch(() => ({}));
        throw new Error(
          errorData.error || "Could not calculate performance analytics."
        );
      }

      const performanceData: PerformanceComparison =
        await performanceResponse.json();

      setResults(data);
      setPerformance(performanceData);
      setRange(selectedRange);
      setHasCompared(true);
    } catch (err) {
      console.error("Compare error:", err);
      setResults([]);
      setPerformance(null);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to compare stocks."
      );
    } finally {
      setLoading(false);
    }
  };

  const chartData = useMemo(
    () =>
      results.map((stock) => {
        const firstPrice = stock.history[0]?.close || 0;

        return {
          symbol: stock.quote.symbol,
          values: stock.history.map((point) =>
            firstPrice > 0
              ? ((point.close - firstPrice) / firstPrice) * 100
              : 0
          ),
        };
      }),
    [results]
  );

  const chartBounds = useMemo(() => {
    const values = chartData.flatMap((item) => item.values);

    if (!values.length) return { min: -5, max: 5 };

    const min = Math.min(0, ...values);
    const max = Math.max(0, ...values);
    const padding = Math.max((max - min) * 0.15, 1);

    return {
      min: min - padding,
      max: max + padding,
    };
  }, [chartData]);

  const bestPerformers = performance?.insights.bestPerformers ?? [];
  const lowestPerformers = performance?.insights.lowestPerformers ?? [];
  const leastVolatileStocks = performance?.insights.leastVolatileStocks ?? [];

  const formatDate = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
  };

  const getRiskClass = (risk: StockAnalysis["riskClassification"]) => {
    if (risk === "LOW") return "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300";
    if (risk === "MODERATE") return "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300";
    if (risk === "HIGH") return "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300";
    return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
  };

  const chartWidth = 760;
  const chartHeight = 280;
  const leftPadding = 55;
  const rightPadding = 18;
  const topPadding = 20;
  const bottomPadding = 35;

  const getY = (value: number) => {
    const usableHeight = chartHeight - topPadding - bottomPadding;

    return (
      topPadding +
      ((chartBounds.max - value) /
        (chartBounds.max - chartBounds.min)) *
        usableHeight
    );
  };

  const getX = (index: number, total: number) => {
    const usableWidth = chartWidth - leftPadding - rightPadding;

    return (
      leftPadding +
      (total <= 1 ? 0 : (index / (total - 1)) * usableWidth)
    );
  };

  const getDailyChange = (quote: Quote) => {
    if (
      quote.price === null ||
      quote.previousClose === null ||
      quote.previousClose === 0
    ) {
      return null;
    }

    return quote.price - quote.previousClose;
  };

  const getDailyChangePercent = (quote: Quote) => {
    const change = getDailyChange(quote);

    if (change === null || quote.previousClose === null) return null;

    return (change / quote.previousClose) * 100;
  };

  return (
    <div className="fp-workspace fp-compare">
      <div className="mx-auto max-w-7xl">
        <PageHero
          eyebrow="FinPilot / Research"
          title="Compare Stocks"
          subtitle="Compare NSE stocks using market quotes and historical performance."
          icon={HeroScale}
          accent="amber"
        />

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Select stocks</h2>
            <span className="text-xs text-slate-500">
              Compare 2–3 NSE-listed stocks
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {symbols.map((symbol, index) => (
              <div key={index} className="flex gap-2">
                <input
                  value={symbol}
                  onChange={(event) =>
                    updateSymbol(index, event.target.value)
                  }
                  placeholder={`Stock ${index + 1} (e.g. TCS)`}
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                />

                {symbols.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeStock(index)}
                    className="rounded-xl border border-slate-300 px-3 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                    aria-label={`Remove stock ${index + 1}`}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {symbols.length < 3 && (
              <button
                type="button"
                onClick={addStock}
                className="rounded-xl border border-blue-500 px-4 py-3 text-sm font-semibold text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950"
              >
                + Add stock
              </button>
            )}

            <button
              type="button"
              onClick={() => compareStocks()}
              disabled={loading}
              className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Comparing..." : "Compare stocks"}
            </button>
          </div>

          <p className="mt-3 text-xs text-slate-500">
            Examples: TCS, INFY, RELIANCE, HDFCBANK.
          </p>
        </section>

        {error && (
          <div className="mt-5 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-500">
            {error}
          </div>
        )}

        {loading && (
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
            Loading quotes and historical performance...
          </div>
        )}

        {!loading && !hasCompared && (
          <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
            <div className="text-4xl">⚖️</div>
            <h2 className="mt-4 text-lg font-semibold">
              Ready to compare?
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Select at least two stocks to compare their performance.
            </p>
          </div>
        )}

        {!loading && results.length > 0 && (
          <>
            <section className="fp-compare-cards mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((stock, index) => {
                const quote = stock.quote;
                const change = getDailyChange(quote);
                const changePercent = getDailyChangePercent(quote);

                return (
                  <div
                    key={quote.symbol}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold">
                        {quote.symbol}
                      </h3>
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: COLORS[index] }}
                      />
                    </div>

                    <p className="mt-4 text-2xl font-bold">
                      {formatPrice(quote.price, quote.currency)}
                    </p>

                    <p
                      className={`mt-2 text-sm font-semibold ${
                        change !== null && change >= 0
                          ? "text-green-600"
                          : "text-red-500"
                      }`}
                    >
                      {change === null
                        ? "Daily change unavailable"
                        : `${change >= 0 ? "+" : ""}${change.toFixed(2)} (${formatPercent(changePercent)})`}
                    </p>

                    <div className="mt-4 border-t border-slate-100 pt-3 text-sm dark:border-slate-800">
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">
                          {range} return
                        </span>
                        <strong
                          className={
                            stock.periodReturn >= 0
                              ? "text-green-600"
                              : "text-red-500"
                          }
                        >
                          {formatPercent(stock.periodReturn)}
                        </strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>

            <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">
                    Historical performance
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Percentage return from the first common trading day
                  </p>
                </div>

                <div className="flex gap-2">
                  {RANGES.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => compareStocks(option)}
                      disabled={loading}
                      className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                        range === option
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 overflow-x-auto">
                <svg
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  className="w-full min-w-[560px]"
                  role="img"
                  aria-label="Historical stock performance comparison"
                >
                  {[0, 1, 2, 3, 4].map((tick) => {
                    const value =
                      chartBounds.max -
                      (tick / 4) *
                        (chartBounds.max - chartBounds.min);

                    const y = getY(value);

                    return (
                      <g key={tick}>
                        <line
                          x1={leftPadding}
                          y1={y}
                          x2={chartWidth - rightPadding}
                          y2={y}
                          stroke="currentColor"
                          opacity="0.12"
                          strokeDasharray="4 4"
                        />
                        <text
                          x={leftPadding - 8}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="11"
                          fill="currentColor"
                          opacity="0.65"
                        >
                          {value.toFixed(1)}%
                        </text>
                      </g>
                    );
                  })}

                  {results[0]?.history && [0,.25,.5,.75,1].map(t=>Math.round(t*(results[0].history.length-1))).filter((v,i,a)=>a.indexOf(v)===i).map(i=><text key={i} x={getX(i,results[0].history.length)} y={chartHeight-8} textAnchor={i===0?'start':i===results[0].history.length-1?'end':'middle'} fontSize="10" fill="currentColor">{results[0].history[i].date}</text>)}
                  {chartBounds.min<=0&&chartBounds.max>=0&&<line x1={leftPadding} x2={chartWidth-rightPadding} y1={getY(0)} y2={getY(0)} stroke="currentColor" opacity=".45" strokeDasharray="5 3"/>}
                  {chartData.map((series, index) => {
                    const points = series.values
                      .map(
                        (value, pointIndex) =>
                          `${getX(pointIndex, series.values.length)},${getY(value)}`
                      )
                      .join(" ");

                    return (
                      <polyline
                        key={series.symbol}
                        points={points}
                        fill="none"
                        stroke={COLORS[index]}
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    );
                  })}
                  {chartData.map((series,index)=>series.values.map((value,i)=><circle key={series.symbol+i} cx={getX(i,series.values.length)} cy={getY(value)} r={chartIndex===i?4:6} fill={chartIndex===i?COLORS[index]:"transparent"} stroke="transparent" onMouseEnter={()=>setChartIndex(i)} onClick={()=>setChartIndex(i)} style={{cursor:'crosshair'}}><title>{series.symbol} · {results[index].history[i].date}: {value.toFixed(2)}%</title></circle>))}
                </svg>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3 text-sm"><label>Inspect date <select className="ml-2 rounded-lg border p-2 dark:bg-slate-800" value={chartIndex??""} onChange={e=>setChartIndex(e.target.value===""?null:Number(e.target.value))}><option value="">Choose a trading date</option>{results[0]?.history.map((p,i)=><option key={p.date} value={i}>{p.date}</option>)}</select></label>{chartIndex!==null&&chartData.map((series,i)=>series.values[chartIndex]!==undefined&&<b key={series.symbol} style={{color:COLORS[i]}}>{series.symbol}: {formatPercent(series.values[chartIndex])}</b>)}</div>
              <div className="mt-4 flex flex-wrap gap-5">
                {results.map((stock, index) => (
                  <div
                    key={stock.quote.symbol}
                    className="flex items-center gap-2 text-sm"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: COLORS[index] }}
                    />
                    <span className="font-medium">
                      {stock.quote.symbol}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-lg font-semibold">
                Side-by-side comparison
              </h2>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800">
                      <th className="px-4 py-3 text-slate-500">
                        Metric
                      </th>
                      {results.map((stock) => (
                        <th
                          key={stock.quote.symbol}
                          className="px-4 py-3"
                        >
                          {stock.quote.symbol}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {[
                      {
                        label: "Current price",
                        getValue: (stock: StockResult) =>
                          formatPrice(
                            stock.quote.price,
                            stock.quote.currency
                          ),
                      },
                      {
                        label: "Previous close",
                        getValue: (stock: StockResult) =>
                          formatPrice(
                            stock.quote.previousClose,
                            stock.quote.currency
                          ),
                      },
                      {
                        label: "Daily change",
                        getValue: (stock: StockResult) => {
                          const change = getDailyChange(stock.quote);
                          return change === null
                            ? "Unavailable"
                            : `${change >= 0 ? "+" : ""}${change.toFixed(2)}`;
                        },
                      },
                      {
                        label: "Daily change %",
                        getValue: (stock: StockResult) =>
                          formatPercent(
                            getDailyChangePercent(stock.quote)
                          ),
                      },
                      {
                        label: `${range} return`,
                        getValue: (stock: StockResult) =>
                          formatPercent(stock.periodReturn),
                      },
                      {
                        label: "Industry",
                        getValue: (stock: StockResult) =>
                          getIndustry(stock.quote.industryInfo),
                      },
                      {
                        label: "Exchange",
                        getValue: (stock: StockResult) =>
                          stock.quote.exchange || "Unavailable",
                      },
                    ].map((metric) => (
                      <tr
                        key={metric.label}
                        className="border-b border-slate-100 last:border-0 dark:border-slate-800"
                      >
                        <td className="px-4 py-4 font-medium text-slate-500">
                          {metric.label}
                        </td>
                        {results.map((stock) => (
                          <td
                            key={stock.quote.symbol}
                            className="px-4 py-4"
                          >
                            {metric.getValue(stock)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {performance && (
              <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">Performance &amp; risk analytics</h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Calculated from the {range} historical closing-price data already loaded above.
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Rule-based analysis
                  </span>
                </div>

                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800">
                        <th className="px-3 py-3 text-slate-500">Metric</th>
                        {performance.analysis.map((stock) => (
                          <th key={stock.symbol} className="px-3 py-3">{stock.symbol}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { label: "Period return", value: (stock: StockAnalysis) => formatPercent(stock.periodReturn) },
                        { label: "Annualized volatility", value: (stock: StockAnalysis) => stock.annualizedVolatility === null ? "Insufficient data" : `${stock.annualizedVolatility.toFixed(2)}%` },
                        { label: "Maximum drawdown", value: (stock: StockAnalysis) => `${stock.maxDrawdown.toFixed(2)}%` },
                        { label: "Average daily return", value: (stock: StockAnalysis) => formatPercent(stock.averageDailyReturn) },
                        { label: "Best trading day", value: (stock: StockAnalysis) => `${formatPercent(stock.bestDay.return)} · ${formatDate(stock.bestDay.date)}` },
                        { label: "Worst trading day", value: (stock: StockAnalysis) => `${formatPercent(stock.worstDay.return)} · ${formatDate(stock.worstDay.date)}` },
                        { label: "Data points", value: (stock: StockAnalysis) => String(stock.observations) },
                      ].map((metric) => (
                        <tr key={metric.label} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                          <td className="px-3 py-3 font-medium text-slate-500">{metric.label}{["Annualized volatility","Maximum drawdown"].includes(metric.label)&&<AgentHelp term={"Explain "+metric.label}/>}</td>
                          {performance.analysis.map((stock) => (
                            <td key={stock.symbol} className="px-3 py-3">{metric.value(stock)}</td>
                          ))}
                        </tr>
                      ))}
                      <tr className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                        <td className="px-3 py-3 font-medium text-slate-500">Historical risk level</td>
                        {performance.analysis.map((stock) => (
                          <td key={stock.symbol} className="px-3 py-3">
                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getRiskClass(stock.riskClassification)}`}>
                              {stock.riskClassification.replaceAll("_", " ")}
                            </span>
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Top period return</p>
                    <p className="mt-2 text-sm font-semibold">{bestPerformers.length ? bestPerformers.join(", ") : "Unavailable"}</p>
                    {bestPerformers.length > 0 && <p className="mt-1 text-xs text-slate-500">{performance.analysis.find((stock) => stock.symbol === bestPerformers[0])?.periodReturn.toFixed(2)}%{bestPerformers.length > 1 ? " (tie)" : ""}</p>}
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Lowest period return</p>
                    <p className="mt-2 text-sm font-semibold">{lowestPerformers.length ? lowestPerformers.join(", ") : "Unavailable"}</p>
                    {lowestPerformers.length > 0 && <p className="mt-1 text-xs text-slate-500">{performance.analysis.find((stock) => stock.symbol === lowestPerformers[0])?.periodReturn.toFixed(2)}%{lowestPerformers.length > 1 ? " (tie)" : ""}</p>}
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Lowest volatility</p>
                    <p className="mt-2 text-sm font-semibold">{leastVolatileStocks.length ? leastVolatileStocks.join(", ") : "Insufficient data"}</p>
                    {leastVolatileStocks.length > 1 && <p className="mt-1 text-xs text-slate-500">Tie</p>}
                  </div>
                </div>

                <p className="mt-4 text-xs leading-5 text-slate-500">
                  {performance.methodology.volatility} {performance.methodology.drawdown} Risk bands: {performance.methodology.riskClassification} {performance.methodology.limitation}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  Historical volatility and drawdown describe past price movements; they are not forecasts or investment recommendations.
                </p>
              </section>
            )}

            {performance && (
              <section className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-5 dark:border-blue-900 dark:bg-blue-950/30">
                <h2 className="font-semibold text-blue-900 dark:text-blue-200">Performance insight</h2>
                <p className="mt-2 text-sm text-blue-800 dark:text-blue-300">
                  {bestPerformers.length > 1
                    ? `${bestPerformers.join(" and ")} share the highest historical return over the ${range} period.`
                    : bestPerformers.length === 1
                      ? `${bestPerformers[0]} has the highest historical return over the ${range} period.`
                      : "A clear top performer could not be identified from the available data."}
                  {` The return spread between the highest and lowest performer is ${performance.insights.returnDifference.toFixed(2)+" percentage points"}.`}
                </p>
                <p className="mt-2 text-xs text-blue-700 dark:text-blue-400">
                  Past performance does not predict future returns. This is not an investment recommendation.
                </p>
              </section>
            )}

            <p className="mt-5 text-xs text-slate-500">
              Market data is retrieved from Yahoo Finance and NSE where
              available. Quotes may be delayed. Historical returns use the
              first and last available daily closing prices. Industry
              information may be unavailable.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export default Compare;