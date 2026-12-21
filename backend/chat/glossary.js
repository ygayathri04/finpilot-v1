// Curated finance glossary for Teacher Mode. Works offline - no API, no key.
// Each entry links to its Wikipedia article as the reference source.
const wiki = (title) => `https://en.wikipedia.org/wiki/${title}`;

const TERMS = [
  {
    id: "pe", names: ["p/e ratio", "pe ratio", "p/e", "price to earnings", "price-to-earnings", "price earnings", "pe multiple"],
    title: "Price-to-Earnings (P/E) ratio", wiki: "Price%E2%80%93earnings_ratio",
    definition: "The P/E ratio compares a company's share price with the profit it earns per share. It tells you how many rupees investors pay today for each rupee of yearly profit.",
    formula: "P/E = Share price ÷ Earnings per share (EPS)",
    example: "If a share trades at ₹2,500 and the company earns ₹100 per share each year, P/E = 2,500 ÷ 100 = 25. Investors are paying ₹25 for every ₹1 of annual profit.",
    usage: "Investors compare a company's P/E with its own history and with similar companies. A higher P/E can mean the market expects faster growth; a lower one can mean cheaper pricing or lower expectations.",
    limits: "P/E ignores debt, is distorted when profits are very low or one-off, and is not comparable across very different industries.",
  },
  {
    id: "pb", names: ["p/b ratio", "pb ratio", "price to book", "price-to-book", "price book"],
    title: "Price-to-Book (P/B) ratio", wiki: "P/B_ratio",
    definition: "P/B compares the share price with the company's book value (assets minus liabilities) per share.",
    formula: "P/B = Share price ÷ Book value per share",
    example: "A bank's book value is ₹200 per share and the share trades at ₹300, so P/B = 300 ÷ 200 = 1.5.",
    usage: "Common for banks and asset-heavy companies. A P/B below 1 means the market values the company below its accounting net worth.",
    limits: "Book value can be out of date, and it says little about asset-light businesses such as software firms.",
  },
  {
    id: "eps", names: ["eps", "earnings per share"],
    title: "Earnings per share (EPS)", wiki: "Earnings_per_share",
    definition: "EPS is the profit attributable to each share of the company.",
    formula: "EPS = (Net profit − preference dividends) ÷ Number of shares",
    example: "Net profit ₹5,000 crore and 500 crore shares gives EPS = ₹10.",
    usage: "Rising EPS over several years usually signals growing profitability. It is the 'E' in the P/E ratio.",
    limits: "EPS can be boosted by buybacks or one-off gains without the business really improving.",
  },
  {
    id: "mcap", names: ["market cap", "market capitalisation", "market capitalization", "marketcap"],
    title: "Market capitalisation", wiki: "Market_capitalization",
    definition: "Market capitalisation is the total market value of all of a company's shares.",
    formula: "Market cap = Share price × Number of shares outstanding",
    example: "100 crore shares at ₹250 each gives a market cap of ₹25,000 crore.",
    usage: "It is used to group companies into large-cap, mid-cap and small-cap. Larger companies are generally less volatile but may grow more slowly.",
    limits: "Market cap is not the company's revenue, profit or the amount of money it holds.",
  },
  {
    id: "dividend", names: ["dividend", "dividends"],
    title: "Dividend", wiki: "Dividend",
    definition: "A dividend is a share of profit a company pays to its shareholders, usually per share.",
    formula: "Total dividend received = Dividend per share × Shares held",
    example: "A ₹10 dividend per share on 200 shares pays you ₹2,000.",
    usage: "Dividends give income without selling shares. Mature, profitable companies tend to pay them regularly.",
    limits: "Dividends are not guaranteed and the share price usually adjusts downward after the payout.",
  },
  {
    id: "dividend_yield", names: ["dividend yield"],
    title: "Dividend yield", wiki: "Dividend_yield",
    definition: "Dividend yield expresses the yearly dividend as a percentage of the current share price.",
    formula: "Dividend yield = (Annual dividend per share ÷ Share price) × 100",
    example: "A ₹20 yearly dividend on a ₹800 share gives a yield of (20 ÷ 800) × 100 = 2.5%.",
    usage: "Income-focused investors compare yields across companies and against bank interest rates.",
    limits: "A very high yield can signal a falling share price or an unsustainable payout.",
  },
  {
    id: "roe", names: ["roe", "return on equity"],
    title: "Return on equity (ROE)", wiki: "Return_on_equity",
    definition: "ROE shows how much profit a company generates from the money shareholders have invested.",
    formula: "ROE = (Net profit ÷ Shareholders' equity) × 100",
    example: "Net profit ₹300 crore on equity of ₹2,000 crore gives ROE = 15%.",
    usage: "A consistently high ROE suggests an efficient business. Compare it only with similar companies.",
    limits: "Heavy debt can inflate ROE, so check it alongside debt levels.",
  },
  {
    id: "de", names: ["debt to equity", "debt-to-equity", "debt equity ratio", "d/e ratio"],
    title: "Debt-to-equity ratio", wiki: "Debt-to-equity_ratio",
    definition: "It compares how much a company has borrowed with the money shareholders have put in.",
    formula: "Debt-to-equity = Total debt ÷ Shareholders' equity",
    example: "Debt of ₹600 crore and equity of ₹400 crore gives 1.5, meaning ₹1.50 of debt for every ₹1 of equity.",
    usage: "Higher values mean more financial risk, especially when profits fall. Banks naturally run high ratios, so compare like with like.",
    limits: "It ignores whether the company can comfortably pay interest; also check interest coverage.",
  },
  {id:"concentration_risk",names:["concentration risk","concentration","single stock risk","overexposure"],title:"Concentration risk",wiki:"Concentration_risk",definition:"When too much of your money depends on one company or sector, a loss in that investment can pull down your whole portfolio.",formula:"Holding weight = Holding value ÷ Total priced portfolio value × 100",example:"If ₹90,000 of a ₹1,00,000 portfolio is in one stock, its weight is 90%. If that stock alone falls 10%, the portfolio loses ₹9,000 (9%).",usage:"Use the allocation chart to see which companies dominate your portfolio.",limits:"Diversification reduces company-specific exposure, but cannot remove all market risk."},
  {
    id: "diversification", names: ["diversification", "diversify", "diversified"],
    title: "Diversification", wiki: "Diversification_(finance)",
    definition: "Diversification means spreading your money across different investments so that one bad outcome does not hurt your whole portfolio.",
    formula: "Concentration of a holding = Value of the holding ÷ Total portfolio value × 100",
    example: "If one stock is ₹60,000 of a ₹1,00,000 portfolio, it is 60% of your portfolio - a high concentration. Spreading across several companies and sectors lowers that dependence.",
    usage: "FinPilot's risk view flags holdings that make up a large share of your portfolio.",
    limits: "Diversification reduces company-specific risk but cannot remove market-wide risk.",
  },
  {
    id: "volatility", names: ["volatility", "volatile"],
    title: "Volatility", wiki: "Volatility_(finance)",
    definition: "Volatility measures how much and how quickly a price moves up and down.",
    formula: "Often measured as the standard deviation of daily returns.",
    example: "A stock that regularly swings ±3% in a day is more volatile than one that usually moves ±0.5%.",
    usage: "Higher volatility means a bumpier ride and a wider range of possible outcomes over short periods.",
    limits: "Past volatility does not predict future moves, and volatility measures swings, not whether prices rise or fall.",
  },
  {
    id: "bull_bear", names: ["bull market", "bear market", "bull and bear", "bull vs bear", "bullish", "bearish"],
    title: "Bull and bear markets", wiki: "Market_trend",
    definition: "A bull market is a sustained period of rising prices and optimism; a bear market is a sustained fall, commonly described as a drop of 20% or more from a recent peak.",
    formula: "Fall from peak (%) = (Peak − Current) ÷ Peak × 100",
    example: "If an index falls from 25,000 to 20,000, that is (5,000 ÷ 25,000) × 100 = 20%, which meets the usual bear-market threshold.",
    usage: "These labels describe the broad mood of the market, not a forecast.",
    limits: "There is no official definition, and markets can switch direction without warning.",
  },
  {
    id: "compound", names: ["compound interest", "compounding", "power of compounding"],
    title: "Compound interest", wiki: "Compound_interest",
    definition: "Compound interest means you earn returns on your original money and on the returns already earned.",
    formula: "Final amount = Principal × (1 + r)^n   (r = rate per period, n = number of periods)",
    example: "₹10,000 at 8% a year for 10 years becomes 10,000 × 1.08^10 ≈ ₹21,589.",
    usage: "The longer you stay invested, the bigger the effect. That is why starting early matters.",
    limits: "Returns on equities are not fixed, so real results vary year to year.",
  },
  {
    id: "sip", names: ["sip", "systematic investment plan"],
    title: "Systematic Investment Plan (SIP)", wiki: "Systematic_investment_plan",
    definition: "A SIP invests a fixed amount at regular intervals, usually monthly, into a mutual fund.",
    formula: "Units bought = Amount invested ÷ NAV on that date",
    example: "Investing ₹5,000 when the NAV is ₹50 buys 100 units; the next month at NAV ₹40 the same ₹5,000 buys 125 units.",
    usage: "It builds a habit and spreads purchases over time, so you do not have to time the market.",
    limits: "A SIP does not guarantee profit or protect against falling markets.",
  },
  {
    id: "mutual_fund", names: ["mutual fund", "mutual funds", "equity vs mutual fund", "equity and mutual fund", "difference between equity and mutual"],
    title: "Mutual funds vs direct equity", wiki: "Mutual_fund",
    definition: "Buying equity means owning shares of specific companies. A mutual fund pools money from many investors and a fund manager invests it across many securities.",
    formula: "NAV = (Total value of fund's holdings − liabilities) ÷ Units outstanding",
    example: "A fund holding ₹1,000 crore of assets with 10 crore units has a NAV of ₹100 per unit.",
    usage: "Direct equity gives control but needs research and carries concentration risk. Funds offer built-in diversification for a fee (expense ratio).",
    limits: "Fund fees reduce returns, and a fund can still lose value.",
  },
  {
    id: "nav", names: ["nav", "net asset value"],
    title: "Net Asset Value (NAV)", wiki: "Net_asset_value",
    definition: "NAV is the per-unit value of a mutual fund, based on the market value of everything it holds.",
    formula: "NAV = (Value of holdings − liabilities) ÷ Units outstanding",
    example: "Assets of ₹500 crore, liabilities of ₹5 crore and 4.95 crore units give NAV = ₹100.",
    usage: "You buy and sell fund units at the NAV. A lower NAV does not mean a fund is cheaper - what matters is returns.",
    limits: "NAV is calculated once a day after markets close.",
  },
  {
    id: "index", names: ["nifty", "sensex", "nifty 50", "stock index", "index"],
    title: "Stock market index (NIFTY 50, SENSEX)", wiki: "Stock_market_index",
    definition: "An index tracks a basket of shares to show how the market or a segment is performing. NIFTY 50 tracks 50 large NSE companies; SENSEX tracks 30 large BSE companies.",
    formula: "Index change (%) = (Today's level − Previous close) ÷ Previous close × 100",
    example: "If NIFTY 50 closes at 24,750 after 25,000, the change is (−250 ÷ 25,000) × 100 = −1%.",
    usage: "FinPilot compares a stock's move with NIFTY 50 to see whether it moved with the market or on its own.",
    limits: "An index is dominated by its largest companies and does not represent every stock.",
  },
  {
    id: "ipo", names: ["ipo", "initial public offering"],
    title: "Initial Public Offering (IPO)", wiki: "Initial_public_offering",
    definition: "An IPO is when a private company first sells shares to the public and lists on a stock exchange.",
    formula: "Market cap at listing = Issue price × Total shares",
    example: "A company issuing 10 crore shares at ₹300 would have a market cap of ₹3,000 crore at the issue price.",
    usage: "IPOs let companies raise money and give investors early access, but demand can push listing prices well above or below the issue price.",
    limits: "New listings have limited trading history, so valuation is harder to judge.",
  },
  {
    id: "stop_loss", names: ["stop loss", "stop-loss"],
    title: "Stop-loss order", wiki: "Order_(exchange)",
    definition: "A stop-loss is an instruction to sell a stock automatically if its price falls to a level you choose, limiting your loss.",
    formula: "Maximum loss per share ≈ Buy price − Stop-loss price",
    example: "Buy at ₹500 with a stop-loss at ₹450: your planned maximum loss is ₹50 per share (10%).",
    usage: "It helps enforce discipline when you cannot watch the market constantly.",
    limits: "In a sharp fall or gap down the sale can happen at a worse price than your stop-loss.",
  },
  {
    id: "asset_allocation", names: ["asset allocation", "equity and debt", "equity vs debt", "debt vs equity"],
    title: "Equity vs debt and asset allocation", wiki: "Asset_allocation",
    definition: "Equity means owning part of a company (higher potential return, higher risk). Debt means lending money for interest, such as bonds or deposits (lower risk, lower return). Asset allocation is how you split money between them.",
    formula: "Equity share of portfolio (%) = Equity value ÷ Total portfolio value × 100",
    example: "₹70,000 in shares and ₹30,000 in fixed deposits is a 70:30 equity-to-debt split.",
    usage: "Your split should match your goals and how much risk you can tolerate.",
    limits: "No split is right for everyone, and it needs rebalancing as markets move.",
  },
  {id:"portfolio_value",names:["portfolio value","current value","market value of holdings"],title:"Portfolio value",wiki:"Portfolio_(finance)",definition:"The current estimated value of the shares you own, based on their available market prices.",formula:"Sum of quantity × current price for every priced holding",example:"3 shares priced at ₹2,000 each are worth ₹6,000.",usage:"Compare current value against the original investment to see unrealised gain or loss.",limits:"Missing prices mean the total is partial; selling may incur fees, taxes or execution differences."},
  {id:"invested",names:["total invested","invested amount","cost basis"],title:"Total invested",wiki:"Cost_basis",definition:"The purchase cost recorded for your existing holdings.",formula:"Sum of quantity × recorded average purchase price",example:"3 shares bought at ₹1,900 cost ₹5,700.",usage:"Use the cost basis to calculate gain or loss.",limits:"FinPilot does not reconstruct historical cash flows, taxes or brokerage."},
  {id:"profit_loss",names:["overall p/l","p&l","profit/loss","profit and loss","unrealised gain"],title:"Holding profit or loss",wiki:"Capital_gain",definition:"The difference between a holding's current market value and the amount paid for it.",formula:"Current value − purchase cost; return = difference ÷ purchase cost × 100",example:"₹6,000 value − ₹5,700 invested = ₹300 unrealised profit.",usage:"Shows the gain or loss if valued at the available quote, before fees and taxes.",limits:"The actual amount realised at sale may differ, and missing quotes must not count as losses."},
  {id:"drawdown",names:["maximum drawdown","max drawdown","drawdown"],title:"Maximum drawdown",wiki:"Drawdown_(economics)",definition:"The largest decline from a previous peak to a later trough within a selected period.",formula:"(Trough value − preceding peak value) ÷ preceding peak value × 100",example:"A decline from ₹10,000 to ₹8,000 is a 20% drawdown.",usage:"Shows the deepest historical decline rather than everyday price fluctuations.",limits:"A past drawdown does not predict the next one."},
  {id:"percentage_points",names:["percentage point difference","percentage points","percentage point"],title:"Percentage points",wiki:"Percentage_point",definition:"The arithmetic difference between two percentages.",formula:"First percentage − second percentage",example:"A stock up 2% and an index up 0.5% differ by 1.5 percentage points.",usage:"Compare daily changes for a stock, benchmark and peers on the same scale.",limits:"A percentage-point comparison alone does not establish the cause."},
  {id:"closing_price",names:["historical closing prices","closing price","previous close"],title:"Historical closing prices",wiki:"Closing_price",definition:"The recorded end-of-session share price for a completed trading day.",formula:"Day change (%) = (available price − previous close) ÷ previous close × 100",example:"A move from ₹100 to ₹102 is +2%.",usage:"Used for historical charts, risk and return calculations.",limits:"Latest sessions may be provisional; adjustments, missing trading days and data-source discrepancies matter."},
  {id:"confidence",names:["evidence confidence","confidence and why"],title:"Evidence confidence",wiki:"Correlation_does_not_imply_causation",definition:"FinPilot's rule-based indicator of the amount and quality of available supporting evidence.",formula:"Uses availability of price movement, market and peer comparisons, and relevance/freshness of filings.",example:"A recent relevant filing can strengthen context but does not prove why the price moved.",usage:"Check the underlying filing and compare with the market before drawing conclusions.",limits:"It is not a calibrated probability or a prediction."},

];

function normalize(text) {
  return ` ${String(text).toLowerCase().replace(/[?!.,]/g, " ").replace(/\s+/g, " ").trim()} `;
}

// Longest matching name wins (so "dividend yield" beats "dividend").
function findTerm(question) {
  const q = normalize(question);
  let best = null;
  for (const term of TERMS) {
    for (const name of term.names) {
      if (q.includes(` ${name} `) && (!best || name.length > best.len)) best = { term, len: name.length };
    }
  }
  return best ? best.term : null;
}

const termSource = (term) => ({ title: `${term.title} - Wikipedia`, url: wikiUrl(term) });
const wikiUrl = (term) => (term.wiki.startsWith("http") ? term.wiki : wiki(term.wiki));

module.exports = { TERMS, findTerm, termSource, wikiUrl };
