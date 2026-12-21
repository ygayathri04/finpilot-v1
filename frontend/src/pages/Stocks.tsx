import MeasuredChart from "../components/MeasuredChart";
import AgentHelp from "../components/AgentHelp";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch, pid } from "../lib/api";
import { freshnessLabel } from "../lib/priceLabel";
import ReportsPanel from "../components/ReportsPanel";
import PageHero, { heroPrimary } from "../components/ui/PageHero";
import { LineChart as HeroLine } from "lucide-react";

type Holding = {
  id: number | string;
  symbol: string;
  quantity: number;
  averagePrice: number;
};

type StockQuote = {
  symbol: string;
  price: number;
  previousClose: number;
  change?: number;
  changePercent?: number | null;
  dataType?: string;
  asOf?: string | null;
  dataDate?: string;
  source?: string;
};

function formatMoney(value: number) {
  return `₹${value.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

function formatPercent(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function MiniChart({symbol}: {symbol:string}) {
 const [range,setRange]=useState('1M'); const [data,setData]=useState<{points:{date:string;value:number}[];source:string;date:string}|null>(null);
 useEffect(()=>{let active=true;setData(null);apiFetch(`/api/market/${encodeURIComponent(symbol)}/history?range=${range}`).then(async r=>{if(!r.ok)return;const d=await r.json();if(active)setData({points:(d.history||[]).map((p:{date:string;close:number})=>({date:p.date,value:p.close})),source:d.source||'Market provider',date:d.latestDate||''})}).catch(()=>{});return()=>{active=false}},[symbol,range]);
 return <div className="fp-stock-chart"><div className="fp-range">{['1M','3M','6M','1Y'].map(r=><button key={r} className={`rounded border px-2 text-xs ${r===range?'font-bold text-indigo-500':''}`} onClick={()=>setRange(r)}>{r}</button>)}<AgentHelp term="Explain historical closing prices and their limitations"/></div>{data?<><MeasuredChart points={data.points}/><p className="text-xs">{data.source} · {data.date}</p></>:<p>Historical chart unavailable or loading.</p>}</div>
}

export default function Stocks() {
  const navigate = useNavigate();

  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [quotes, setQuotes] = useState<
    Record<string, StockQuote>
  >({});

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showAddForm, setShowAddForm] =
    useState(false);

  const [editingId, setEditingId] =
    useState<number | string | null>(null);

  const [formSymbol, setFormSymbol] =
    useState("");

  const [formQuantity, setFormQuantity] =
    useState("");

  const [formPrice, setFormPrice] =
    useState("");

  const [search, setSearch] =
    useState("");

  // --------------------------------
  // Fetch holdings
  // --------------------------------

  const fetchHoldings = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await apiFetch(`/api/holdings/${pid()}`);

      if (!response.ok) {
        throw new Error(
          "Failed to load holdings."
        );
      }

      const data = await response.json();

      const loadedHoldings =
        Array.isArray(data)
          ? data
          : Array.isArray(data.holdings)
          ? data.holdings
          : [];

      setHoldings(
        loadedHoldings.map((item: any) => ({
          id: item.id,
          symbol: item.symbol,
          quantity: Number(item.quantity),
          averagePrice: Number(
            item.averagePrice ??
              item.average_price ??
              0
          ),
        }))
      );
    } catch (err) {
      console.error(
        "Failed to load holdings:",
        err
      );

      setError(
        "Could not load your stocks. Make sure the backend is running."
      );
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------
  // Fetch stock quote
  // --------------------------------

  const fetchQuote = async (
    symbol: string
  ) => {
    try {
      const response = await apiFetch(`/api/market/${symbol}`
      );

      if (!response.ok) return;

      const data = await response.json();

      setQuotes((previous) => ({
        ...previous,
        [symbol]: data,
      }));
    } catch (err) {
      console.error(
        `Failed to load quote for ${symbol}:`,
        err
      );
    }
  };

  // --------------------------------
  // Initial load
  // --------------------------------

  useEffect(() => {
    fetchHoldings();
  }, []);

  // --------------------------------
  // Load prices
  // --------------------------------

  useEffect(() => {
    const symbols = [
      ...new Set(
        holdings.map((holding) =>
          holding.symbol.toUpperCase()
        )
      ),
    ];

    symbols.forEach((symbol) => {
      fetchQuote(symbol);
    });

    // Keep prices fresh while the page is open (free live source, ~15 min delayed).
    const timer = window.setInterval(() => {
      symbols.forEach((symbol) => {
        fetchQuote(symbol);
      });
    }, 60_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdings]);

  // --------------------------------
  // Search
  // --------------------------------

  const filteredHoldings = useMemo(() => {
    const query =
      search.trim().toUpperCase();

    if (!query) {
      return holdings;
    }

    return holdings.filter((holding) =>
      holding.symbol
        .toUpperCase()
        .includes(query)
    );
  }, [holdings, search]);

  // --------------------------------
  // Reset add/edit state
  // --------------------------------

  const resetForm = () => {
    setFormSymbol("");
    setFormQuantity("");
    setFormPrice("");
    setEditingId(null);
    setShowAddForm(false);
  };

  // --------------------------------
  // Add holding
  // --------------------------------

  const handleAdd = async () => {
    const symbol =
      formSymbol.trim().toUpperCase();

    const quantity =
      Number(formQuantity);

    const averagePrice =
      Number(formPrice);

    if (
      !symbol ||
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      !Number.isFinite(averagePrice) ||
      averagePrice <= 0
    ) {
      setError(
        "Please enter a valid stock, quantity and average price."
      );
      return;
    }

    try {
      setError("");

      const response = await apiFetch("/api/holdings",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            portfolio_id: pid(),
            symbol,
            quantity,
            average_price: averagePrice,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(
          "Failed to add holding."
        );
      }

      resetForm();
      await fetchHoldings();
    } catch (err) {
      console.error(
        "Failed to add holding:",
        err
      );

      setError(
        "Could not add this stock."
      );
    }
  };

  // --------------------------------
  // Start editing
  // --------------------------------

  const startEditing = (
    holding: Holding
  ) => {
    setError("");

    setEditingId(holding.id);

    setFormSymbol(holding.symbol);

    setFormQuantity(
      String(holding.quantity)
    );

    setFormPrice(
      String(holding.averagePrice)
    );

    // IMPORTANT:
    // Do NOT open the top form.
    // The edit form appears inside
    // the selected stock card.
    setShowAddForm(false);
  };

  // --------------------------------
  // Update holding
  // --------------------------------

  const handleUpdate = async () => {
    if (editingId === null) return;

    const quantity =
      Number(formQuantity);

    const averagePrice =
      Number(formPrice);

    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      !Number.isFinite(averagePrice) ||
      averagePrice <= 0
    ) {
      setError(
        "Please enter a valid quantity and average price."
      );
      return;
    }

    try {
      setError("");

      const response = await apiFetch(`/api/holdings/${editingId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            quantity,
            average_price: averagePrice,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(
          "Failed to update holding."
        );
      }

      resetForm();

      await fetchHoldings();
    } catch (err) {
      console.error(
        "Failed to update holding:",
        err
      );

      setError(
        "Could not update this holding."
      );
    }
  };

  // --------------------------------
  // Remove holding
  // --------------------------------

  const handleRemove = async (
    id: number | string
  ) => {
    const confirmed =
      window.confirm(
        "Remove this stock from your holdings?"
      );

    if (!confirmed) return;

    try {
      setError("");

      const response = await apiFetch(`/api/holdings/${id}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error(
          "Failed to remove holding."
        );
      }

      if (editingId === id) {
        resetForm();
      }

      await fetchHoldings();
    } catch (err) {
      console.error(
        "Failed to remove holding:",
        err
      );

      setError(
        "Could not remove this holding."
      );
    }
  };

  // --------------------------------
  // Portfolio totals
  // --------------------------------

  const totalInvested =
    holdings.reduce(
      (total, holding) =>
        total +
        holding.quantity *
          holding.averagePrice,
      0
    );

  // Only holdings that have a real price count towards value and P&L.
  const pricedHoldings = holdings.filter(
    (holding) => quotes[holding.symbol.toUpperCase()]?.price != null
  );

  const totalCurrentValue = pricedHoldings.reduce(
    (total, holding) =>
      total + holding.quantity * quotes[holding.symbol.toUpperCase()].price,
    0
  );

  const pricedInvested = pricedHoldings.reduce(
    (total, holding) => total + holding.quantity * holding.averagePrice,
    0
  );

  const unpricedCount = holdings.length - pricedHoldings.length;

  const totalPnL = totalCurrentValue - pricedInvested;

  return (
    <div className="fp-workspace fp-stocks">
      <div className="mx-auto max-w-7xl">

        {/* =================================
            HEADER
        ================================= */}

        <PageHero
          eyebrow="FinPilot Stocks"
          title="My Stocks"
          subtitle="Manage your holdings, update quantities and prices, and quickly explore each stock."
          icon={HeroLine}
          accent="emerald"
        >
          <button
            onClick={() => {
              if (editingId !== null) {
                resetForm();
                return;
              }

              setShowAddForm(!showAddForm);
            }}
            className={heroPrimary}
          >
            {showAddForm ? "Close" : "+ Add Stock"}
          </button>
        </PageHero>

        {/* =================================
            SUMMARY
        ================================= */}

        <div className="fp-stock-summary grid gap-3 sm:grid-cols-3">

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm text-slate-500">
              Invested
            </p>

            <p className="mt-2 text-2xl font-bold">
              {formatMoney(
                totalInvested
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm text-slate-500">
              {unpricedCount>0?"Priced holdings value":"Current value"}
            </p>

            <p className="mt-2 text-2xl font-bold">
              {pricedHoldings.length===0&&holdings.length>0?"Unavailable":formatMoney(totalCurrentValue)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm text-slate-500">
              {unpricedCount>0?"Priced holdings P&L":"Overall P&L"}
            </p>

            <p
              className={`mt-2 text-2xl font-bold ${
                totalPnL >= 0
                  ? "text-emerald-500"
                  : "text-red-500"
              }`}
            >
              {pricedHoldings.length===0&&holdings.length>0?"Unavailable":(totalPnL>=0?"+":"")+formatMoney(totalPnL)}
            </p>
            {unpricedCount > 0 && (
              <p className="mt-1 text-[11px] text-amber-600">
                Excludes {unpricedCount} holding(s) with no price; return uses priced cost basis
              </p>
            )}
          </div>

        </div>

        {/* =================================
            ADD STOCK FORM
        ================================= */}

        {showAddForm && (
          <section className="mt-6 rounded-2xl border border-blue-500/20 bg-white p-6 shadow-sm dark:border-blue-500/20 dark:bg-slate-900">

            <p className="text-sm font-semibold uppercase tracking-wider text-blue-500">
              Add Holding
            </p>

            <h2 className="mt-1 text-xl font-bold">
              Add a stock to your portfolio
            </h2>

            <div className="mt-5 grid gap-4 md:grid-cols-3">

              <div>
                <label className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  NSE Symbol
                </label>

                <input
                  value={formSymbol}
                  onChange={(e) =>
                    setFormSymbol(
                      e.target.value
                    )
                  }
                  placeholder="TCS"
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  Quantity
                </label>

                <input
                  type="number"
                  min="1"
                  value={formQuantity}
                  onChange={(e) =>
                    setFormQuantity(
                      e.target.value
                    )
                  }
                  placeholder="10"
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  Average buy price
                </label>

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formPrice}
                  onChange={(e) =>
                    setFormPrice(
                      e.target.value
                    )
                  }
                  placeholder="2150"
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

            </div>

            <div className="mt-5 flex gap-3">

              <button
                onClick={handleAdd}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Add Stock
              </button>

              <button
                onClick={resetForm}
                className="rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                Cancel
              </button>

            </div>
          </section>
        )}

        {/* =================================
            ERROR
        ================================= */}

        {error && (
          <div className="mt-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-500">
            {error}
          </div>
        )}

        {/* =================================
            HOLDINGS HEADER + SEARCH
        ================================= */}

        <div className="mt-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

          <div>
            <h2 className="text-xl font-bold">
              Your holdings
            </h2>

            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {holdings.length} holding
              {holdings.length === 1
                ? ""
                : "s"} tracked
            </p>
          </div>

          <input
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
            placeholder="Search your stocks..."
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500 sm:w-64 dark:border-slate-700 dark:bg-slate-900"
          />

        </div>

        {/* =================================
            HOLDINGS
        ================================= */}

        {loading ? (
          <div className="fp-holdings-grid mt-4 grid gap-4 lg:grid-cols-2 items-start">

            {[1, 2].map((item) => (
              <div
                key={item}
                className="h-96 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-900"
              />
            ))}

          </div>
        ) : filteredHoldings.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">

            <div className="text-4xl">
              📈
            </div>

            <h3 className="mt-4 text-lg font-semibold">
              No stocks found
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              Add a stock to start tracking it
              here.
            </p>

          </div>
        ) : (
          <div className="fp-holdings-grid mt-4 grid gap-4 lg:grid-cols-2 items-start">

            {filteredHoldings.map(
              (holding) => {
                const quote =
                  quotes[
                    holding.symbol.toUpperCase()
                  ];

                const hasPrice =
                  quote?.price != null;

                const currentPrice =
                  quote?.price ??
                  holding.averagePrice;

                const invested =
                  holding.quantity *
                  holding.averagePrice;

                const currentValue =
                  holding.quantity *
                  currentPrice;

                const pnl =
                  currentValue -
                  invested;

                const changePercent =
                  quote?.changePercent ??
                  0;

                const hasChange =
                  quote?.changePercent != null;

                const isEditing =
                  editingId === holding.id;

                return (
                  <article
                    key={holding.id}
                    className={`fp-stock-card rounded-2xl border bg-white p-5 shadow-sm transition dark:bg-slate-900 ${
                      isEditing
                        ? "border-blue-400 shadow-md"
                        : "border-slate-200 hover:shadow-md dark:border-slate-800"
                    }`}
                  >

                    {/* =========================
                        CARD HEADER
                    ========================= */}

                    <div className="flex items-start justify-between gap-4">

                      <div>
                        <div className="fp-stock-title">

                          <span className="fp-ticker-avatar">{holding.symbol.slice(0,2)}</span><h3 className="text-xl font-bold">
                            {holding.symbol}
                          </h3>

                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                              changePercent >= 0
                                ? "bg-emerald-500/10 text-emerald-500"
                                : "bg-red-500/10 text-red-500"
                            }`}
                          >
                            {hasChange
                              ? formatPercent(changePercent)
                              : "—"}
                          </span>

                        </div>

                        <p className="mt-1 text-sm text-slate-500">
                          NSE
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-xs text-slate-500">
                          Current price
                        </p>

                        <p className="mt-1 text-xl font-bold">
                          {hasPrice
                            ? formatMoney(currentPrice)
                            : "Unavailable"}
                        </p>

                        {quote && (
                          <p className="mt-1 text-[11px] text-slate-500">
                            {freshnessLabel(quote)}
                          </p>
                        )}
                        {!hasPrice && (
                          <p className="mt-1 text-[11px] text-amber-600">
                            No price right now - P&amp;L not shown
                          </p>
                        )}
                      </div>

                    </div>

                    {/* =========================
                        MINI CHART
                    ========================= */}

                    <details className="mt-4 rounded-xl border border-slate-200 p-3 dark:border-slate-700"><summary className="cursor-pointer text-sm font-semibold text-indigo-500">View price history &amp; chart</summary><MiniChart symbol={holding.symbol} /></details>

                    {/* =========================
                        INLINE EDIT
                    ========================= */}

                    {isEditing ? (
                      <div className="mt-5 rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">

                        <div className="mb-3">
                          <p className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                            Editing{" "}
                            {holding.symbol}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            Update the quantity or
                            average buy price below.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                          <div>
                            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                              Quantity
                            </label>

                            <input
                              type="number"
                              min="1"
                              value={formQuantity}
                              onChange={(e) =>
                                setFormQuantity(
                                  e.target.value
                                )
                              }
                              autoFocus
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                            />
                          </div>

                          <div>
                            <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                              Average buy price
                            </label>

                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={formPrice}
                              onChange={(e) =>
                                setFormPrice(
                                  e.target.value
                                )
                              }
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-950"
                            />
                          </div>

                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">

                          <button
                            onClick={
                              handleUpdate
                            }
                            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                          >
                            Save Changes
                          </button>

                          <button
                            onClick={
                              resetForm
                            }
                            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                          >
                            Cancel
                          </button>

                        </div>
                      </div>
                    ) : (
                      /* =========================
                         NORMAL STATS
                      ========================= */

                      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">

                        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                          <p className="text-xs text-slate-500">
                            Quantity
                          </p>

                          <p className="mt-1 font-semibold">
                            {holding.quantity}
                          </p>
                        </div>

                        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                          <p className="text-xs text-slate-500">
                            Avg. price
                          </p>

                          <p className="mt-1 font-semibold">
                            {formatMoney(
                              holding.averagePrice
                            )}
                          </p>
                        </div>

                        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                          <p className="text-xs text-slate-500">
                            Invested
                          </p>

                          <p className="mt-1 font-semibold">
                            {formatMoney(
                              invested
                            )}
                          </p>
                        </div>

                        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                          <p className="text-xs text-slate-500">
                            P&L
                          </p>

                          <p
                            className={`mt-1 font-semibold ${
                              !hasPrice
                                ? "text-slate-400"
                                : pnl >= 0
                                  ? "text-emerald-500"
                                  : "text-red-500"
                            }`}
                          >
                            {!hasPrice
                              ? "—"
                              : `${pnl >= 0 ? "+" : ""}${formatMoney(pnl)}`}
                          </p>
                        </div>

                      </div>
                    )}

                    {/* =========================
                        ACTIONS
                    ========================= */}

                    {!isEditing && (
                      <div className="mt-6 flex flex-wrap gap-2">

                        <button
                          onClick={() =>
                            startEditing(
                              holding
                            )
                          }
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-blue-300 hover:text-blue-600 dark:border-slate-700 dark:text-slate-300"
                        >
                          ✏️ Edit
                        </button>

                        <button
                          onClick={() =>
                            handleRemove(
                              holding.id
                            )
                          }
                          className="rounded-lg border border-red-500/20 px-3 py-2 text-xs font-semibold text-red-500 hover:bg-red-500/5"
                        >
                          🗑️ Remove
                        </button>

                        <button
                          onClick={() =>
                            navigate(
                              `/intelligence?symbol=${holding.symbol.toUpperCase()}`
                            )
                          }
                          className="ml-auto rounded-lg bg-blue-500/10 px-3 py-2 text-xs font-semibold text-blue-500 hover:bg-blue-500/20"
                        >
                          🧠 Learn more →
                        </button>

                      </div>
                    )}

                  </article>
                );
              }
            )}

          </div>
        )}

        <div className="mt-8">
          <ReportsPanel />
        </div>

        {/* =================================
            BOTTOM EXPLANATION
        ================================= */}

        <div className="mt-8 rounded-2xl border border-blue-500/20 bg-blue-500/5 p-5">

          <p className="font-semibold text-blue-500">
            💡 Want to understand a stock?
          </p>

          <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">
            Use{" "}
            <strong>Learn more</strong> on any
            holding to open FinPilot Intelligence
            and investigate its movement, market
            context, sector peers, and recent
            company events.
          </p>

        </div>

      </div>
    </div>
  );
}