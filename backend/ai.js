// =====================================================
// FINPILOT AI - TEACHER MODE + PORTFOLIO + STOCK REASONING
// =====================================================
const {
  getFundamentals
} = require("./services/fundamentalsService");
// ================= FINANCIAL LESSONS =================

const lessons = {
  "pe ratio": {
    title: "P/E Ratio (Price-to-Earnings)",
    meaning:
      "The P/E ratio tells you how much investors are paying for every ₹1 of a company's earnings.",
    formula:
      "P/E = Market Price per Share / Earnings per Share (EPS)",
    example:
      "If a share costs ₹500 and its EPS is ₹25, P/E = 500 / 25 = 20.",
    takeaway:
      "A P/E of 20 means investors pay ₹20 for every ₹1 of annual earnings. Compare companies in similar industries."
  },

  eps: {
    title: "Earnings Per Share",
    meaning:
      "EPS tells you how much profit a company earns for each outstanding share.",
    formula:
      "EPS = Net Profit / Number of Outstanding Shares",
    example:
      "If net profit is ₹10 lakh and there are 1 lakh shares, EPS = ₹10.",
    takeaway:
      "Higher EPS can indicate stronger earnings, but compare it with previous periods and competitors."
  },

  cagr: {
    title: "CAGR (Compound Annual Growth Rate)",
    meaning:
      "CAGR measures the average annual growth rate of an investment over a period.",
    formula:
      "CAGR = [(Ending Value / Beginning Value)^(1 / Years) - 1] × 100",
    example:
      "An investment grows from ₹10,000 to ₹15,000 in 3 years. CAGR is approximately 14.47%.",
    takeaway:
      "CAGR smooths the growth rate. It does not mean the investment grew by the same percentage every year."
  },

  volatility: {
    title: "Volatility",
    meaning:
      "Volatility measures how much an asset's returns fluctuate over time.",
    formula:
      "Historical volatility = Standard Deviation of Returns × √252 (annualized for daily trading data)",
    example:
      "A stock with larger daily price swings generally has higher volatility than one with smaller swings.",
    takeaway:
      "Higher volatility means greater uncertainty. It does not automatically mean a stock is a bad investment."
  },

  diversification: {
    title: "Diversification",
    meaning:
      "Diversification means spreading investments across different companies, sectors, or asset classes.",
    formula:
      "Holding Weight = Holding Value / Total Portfolio Value × 100",
    example:
      "If one stock represents ₹40,000 of a ₹1,00,000 portfolio, its portfolio weight is 40%.",
    takeaway:
      "Diversification can reduce concentration risk, but it cannot eliminate all investment risk."
  },

  drawdown: {
    title: "Maximum Drawdown",
    meaning:
      "Maximum drawdown measures the largest decline from a previous portfolio peak to a subsequent trough.",
    formula:
      "Drawdown = (Current Value - Previous Peak) / Previous Peak × 100",
    example:
      "A portfolio falls from ₹1,00,000 to ₹80,000. Its drawdown is -20%.",
    takeaway:
      "Maximum drawdown helps explain historical downside risk. It does not predict future losses."
  },

  "market cap": {
    title: "Market Capitalization",
    meaning:
      "Market capitalization is the total market value of a company's outstanding shares.",
    formula:
      "Market Cap = Share Price × Total Outstanding Shares",
    example:
      "If a company has 10 lakh shares priced at ₹100, its market cap is ₹10 crore.",
    takeaway:
      "Market capitalization helps classify companies by size, not by investment quality."
  },

  dividend: {
    title: "Dividend",
    meaning:
      "A dividend is a portion of a company's profits distributed to eligible shareholders.",
    formula:
      "Dividend Yield = Annual Dividend per Share / Current Share Price × 100",
    example:
      "If annual dividend is ₹5 and the share price is ₹100, dividend yield is 5%.",
    takeaway:
      "Dividends are not guaranteed. Companies can change or stop dividend payments."
  },

  sip: {
    title: "Systematic Investment Plan (SIP)",
    meaning:
      "An SIP invests a fixed amount at regular intervals, commonly in mutual funds.",
    formula:
      "The number of units purchased = Investment Amount / Applicable NAV",
    example:
      "Investing ₹1,000 when NAV is ₹50 buys 20 units.",
    takeaway:
      "SIPs encourage disciplined investing, but returns are not guaranteed."
  },
  "roe": {
    title: "Return on Equity (ROE)",
    meaning: "ROE measures how efficiently a company generates profit from shareholders' equity.",
    formula: "ROE = Net Profit / Average Shareholders' Equity × 100",
    example: "If net profit is ₹20 crore and average equity is ₹100 crore, ROE is 20%.",
    takeaway: "Compare ROE across similar businesses and check whether high ROE is supported by sustainable profits rather than excessive debt."
  },
  "roa": {
    title: "Return on Assets (ROA)",
    meaning: "ROA measures how efficiently a company uses its assets to generate profit.",
    formula: "ROA = Net Profit / Average Total Assets × 100",
    example: "A profit of ₹10 crore on average assets of ₹200 crore gives an ROA of 5%.",
    takeaway: "Asset-heavy industries naturally have different ROA levels; compare companies within similar industries."
  },
  "pb ratio": {
    title: "Price-to-Book (P/B) Ratio",
    meaning: "P/B compares a company's market price with its book value per share.",
    formula: "P/B = Market Price per Share / Book Value per Share",
    example: "A share price of ₹200 and book value per share of ₹100 gives a P/B of 2.",
    takeaway: "P/B can be useful for financial companies, but book value may not capture the value of intangible assets."
  },
  "debt to equity": {
    title: "Debt-to-Equity Ratio",
    meaning: "Debt-to-equity compares borrowed funds with shareholders' equity.",
    formula: "Debt-to-Equity = Total Debt / Shareholders' Equity",
    example: "Debt of ₹50 crore and equity of ₹100 crore gives a ratio of 0.5.",
    takeaway: "Interpret the ratio by industry and examine whether operating cash flow can service the debt."
  },
  "current ratio": {
    title: "Current Ratio",
    meaning: "The current ratio measures whether current assets can cover current liabilities.",
    formula: "Current Ratio = Current Assets / Current Liabilities",
    example: "Current assets of ₹120 crore divided by current liabilities of ₹60 crore gives 2.0.",
    takeaway: "A higher ratio may indicate short-term coverage, but very high levels can also mean inefficient use of assets."
  },
  "quick ratio": {
    title: "Quick Ratio",
    meaning: "The quick ratio measures short-term liquidity excluding inventory and other less liquid current assets.",
    formula: "Quick Ratio = (Current Assets − Inventory − Prepaid Expenses) / Current Liabilities",
    example: "Quick assets of ₹80 crore and current liabilities of ₹40 crore give a ratio of 2.0.",
    takeaway: "It is a stricter liquidity measure than the current ratio; appropriate levels vary by business."
  },
  "gross margin": {
    title: "Gross Profit Margin",
    meaning: "Gross margin shows the share of revenue remaining after direct cost of goods or services.",
    formula: "Gross Margin = (Revenue − Cost of Goods Sold) / Revenue × 100",
    example: "Revenue of ₹100 crore and direct costs of ₹60 crore give a gross margin of 40%.",
    takeaway: "Track its direction over time and compare companies with similar business models."
  },
  "operating margin": {
    title: "Operating Profit Margin",
    meaning: "Operating margin measures the share of revenue left after operating expenses, before interest and tax.",
    formula: "Operating Margin = Operating Profit / Revenue × 100",
    example: "Operating profit of ₹15 crore on revenue of ₹100 crore gives a margin of 15%.",
    takeaway: "A rising margin may indicate better cost control, pricing power or a favourable business mix."
  },
  "net profit margin": {
    title: "Net Profit Margin",
    meaning: "Net profit margin shows how much of each rupee of revenue remains as profit after all expenses.",
    formula: "Net Profit Margin = Net Profit / Revenue × 100",
    example: "Net profit of ₹8 crore on revenue of ₹100 crore gives an 8% margin.",
    takeaway: "Compare trends over multiple periods and watch for one-off gains or exceptional expenses."
  },
  "free cash flow": {
    title: "Free Cash Flow (FCF)",
    meaning: "Free cash flow is cash generated after capital expenditure, available for debt repayment, reinvestment or shareholder returns.",
    formula: "FCF = Cash Flow from Operations − Capital Expenditure",
    example: "Operating cash flow of ₹30 crore less capital expenditure of ₹12 crore gives FCF of ₹18 crore.",
    takeaway: "Positive and consistent FCF can support financial flexibility, but context and business stage matter."
  },
  "working capital": {
    title: "Working Capital",
    meaning: "Working capital is the difference between current assets and current liabilities.",
    formula: "Working Capital = Current Assets − Current Liabilities",
    example: "Current assets of ₹150 crore less current liabilities of ₹110 crore gives ₹40 crore.",
    takeaway: "Changes in working capital affect day-to-day liquidity and cash conversion."
  },
  "book value": {
    title: "Book Value per Share",
    meaning: "Book value per share represents accounting shareholders' equity attributable to each share.",
    formula: "Book Value per Share = (Total Assets − Total Liabilities − Preferred Equity) / Shares Outstanding",
    example: "Equity of ₹500 crore divided by 100 crore shares gives ₹5 per share.",
    takeaway: "Book value is an accounting measure and may differ substantially from economic or market value."
  },
  "intrinsic value": {
    title: "Intrinsic Value",
    meaning: "Intrinsic value is an estimate of what an asset may be worth based on expected future cash flows or other valuation methods.",
    formula: "One approach: Intrinsic Value = Present Value of Expected Future Cash Flows",
    example: "A discounted cash-flow model estimates future cash flows and discounts them to today's value.",
    takeaway: "Intrinsic value depends on assumptions; it is an estimate, not an observable exact price."
  },
  "dividend payout ratio": {
    title: "Dividend Payout Ratio",
    meaning: "The dividend payout ratio measures the proportion of earnings distributed as dividends.",
    formula: "Payout Ratio = Dividends / Net Income × 100",
    example: "Dividends of ₹30 crore from net income of ₹100 crore give a payout ratio of 30%.",
    takeaway: "A sustainable payout depends on cash flow, debt, growth opportunities and earnings stability."
  },
  "beta": {
    title: "Beta",
    meaning: "Beta estimates how sensitive a security's returns have been to movements in a benchmark.",
    formula: "Beta = Covariance(Security Returns, Market Returns) / Variance(Market Returns)",
    example: "A beta of 1.2 historically indicates about 1.2% movement for a 1% benchmark move, on average, within the estimated period.",
    takeaway: "Beta is historical and does not measure every type of risk or guarantee future behaviour."
  },
  "alpha": {
    title: "Alpha",
    meaning: "Alpha measures performance relative to a benchmark or expected return after accounting for a chosen risk model.",
    formula: "Alpha = Portfolio Return − Expected Return (model-based)",
    example: "If a model expects 10% and the portfolio returns 12%, estimated alpha is 2 percentage points.",
    takeaway: "Alpha depends on the benchmark, period and model used."
  },
  "sharpe ratio": {
    title: "Sharpe Ratio",
    meaning: "The Sharpe ratio measures excess return per unit of return volatility.",
    formula: "Sharpe Ratio = (Portfolio Return − Risk-Free Rate) / Standard Deviation of Portfolio Returns",
    example: "A 12% return, 4% risk-free rate and 8% volatility give a Sharpe ratio of 1.0.",
    takeaway: "Compare Sharpe ratios over the same period and methodology; it does not capture every downside risk."
  },
  "mutual fund": {
    title: "Mutual Fund",
    meaning: "A mutual fund pools money from investors and invests it according to a stated investment objective.",
    formula: "Investor's Fund Value = Units Held × Applicable NAV",
    example: "Holding 100 units at an NAV of ₹25 represents ₹2,500 before applicable costs or taxes.",
    takeaway: "Review the scheme objective, costs, risk, portfolio and performance consistency."
  },
  "etf": {
    title: "Exchange-Traded Fund (ETF)",
    meaning: "An ETF is a fund whose units trade on an exchange, often tracking an index or asset basket.",
    formula: "ETF Market Value = Units Held × Market Price per Unit",
    example: "Ten ETF units at ₹200 each have a market value of ₹2,000.",
    takeaway: "Market price can differ slightly from NAV; check liquidity, tracking difference and expenses."
  },
  "bond": {
    title: "Bond",
    meaning: "A bond is a debt instrument through which an issuer borrows money and promises specified payments under its terms.",
    formula: "Current Yield = Annual Coupon Payment / Current Bond Price × 100",
    example: "A bond paying ₹60 annually and trading at ₹1,000 has a current yield of 6%.",
    takeaway: "Bond prices can change with interest rates, credit quality and time to maturity."
  },
  "ipo": {
    title: "Initial Public Offering (IPO)",
    meaning: "An IPO is the process through which a company offers shares to public investors and lists on a stock exchange.",
    formula: "No single universal IPO valuation formula; assess earnings, cash flows, risks and offer price.",
    example: "If an IPO offer price is ₹100 per share, an application for 10 shares represents ₹1,000 before charges.",
    takeaway: "An IPO can list above or below its offer price; read the offer documents and understand use of proceeds and risks."
  }
};

// ================= HELPER FUNCTIONS =================

function formatINR(value) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "Not available";
  }

  return `₹${amount.toLocaleString("en-IN", {
    maximumFractionDigits: 2
  })}`;
}

function getMessageText(message) {
  return String(message?.text || message?.content || "");
}

function getPreviousAssistantMessage(history) {
  return [...history].reverse().find(message =>
    ["ai", "assistant"].includes(message.role)
  );
}

// ================= PORTFOLIO ANSWERS =================

function getPortfolioAnswer(q, context = {}) {
  const analytics = context.analytics;
  const holdings = Array.isArray(context.holdings)
    ? context.holdings
    : [];

  const wantsRisk =
    q.includes("risk") ||
    q.includes("risky") ||
    q.includes("concentration");

  const wantsHoldings =
    q.includes("holding") ||
    q.includes("stocks") ||
    q.includes("shares");

  const wantsPerformance =
    q.includes("performance") ||
    q.includes("profit") ||
    q.includes("loss") ||
    q.includes("doing");

  // Combined holdings and risk answer
  if (wantsRisk && wantsHoldings) {
    const answer = [
      "📊 Your Portfolio Holdings and Risk Analysis",
      "",
      "1. Current Holdings"
    ];

    if (holdings.length) {
      holdings.forEach(h => {
        answer.push(
          `${h.symbol}: ${h.quantity} shares, average purchase price ${formatINR(h.average_price)}`
        );
      });
    } else {
      answer.push("No holdings are currently recorded.");
    }

    answer.push("", "2. Portfolio Risk");

    const risk = context.risk;

    if (risk) {
      answer.push(
        `Risk level: ${risk.riskLevel || "Not available"}`,
        `Diversification score: ${risk.diversification ?? "Not available"}`,
        "",
        "Concentration:"
      );

      if (
        Array.isArray(risk.concentration) &&
        risk.concentration.length
      ) {
        risk.concentration.forEach(item => {
          const percentage = Number(item.percentage);

          answer.push(
            `${item.symbol}: ${
              Number.isFinite(percentage)
                ? percentage.toFixed(2) + "%"
                : "Not available"
            }`
          );
        });
      } else {
        answer.push("Concentration details are unavailable.");
      }

      answer.push("", "Risk flags:");

      if (
        Array.isArray(risk.riskFlags) &&
        risk.riskFlags.length
      ) {
        risk.riskFlags.forEach(flag => {
          answer.push(`• ${flag}`);
        });
      } else {
        answer.push("No risk flags were returned by the risk service.");
      }
    } else {
      answer.push(
        "Risk analysis is currently unavailable. Please check the Risk Analysis section."
      );
    }

    answer.push(
      "",
      "3. What this means",
      "A concentrated portfolio depends heavily on a smaller number of investments. Diversification can reduce concentration risk, but cannot eliminate all market risk.",
      "",
      "Note: Average purchase price is not necessarily the current market price. Risk indicators do not predict future returns."
    );

    return answer.join("\n");
  }

  // Portfolio performance
  if (wantsPerformance) {
    if (!analytics) {
      return "I couldn't retrieve your portfolio performance right now. Please try again after the analytics service is available.";
    }

    const profit = Number(analytics.totalProfitLoss);
    const percentage = Number(analytics.returnPercentage);

    return [
      "📊 Your Portfolio Performance",
      "",
      `• Total invested: ${formatINR(analytics.totalInvested)}`,
      `• Current value: ${formatINR(analytics.totalCurrentValue)}`,
      `• Profit/Loss: ${
        Number.isFinite(profit)
          ? (profit >= 0 ? "+" : "") + formatINR(profit)
          : "Not available"
      }`,
      `• Overall return: ${
        Number.isFinite(percentage)
          ? (percentage >= 0 ? "+" : "") + percentage.toFixed(2) + "%"
          : "Not available"
      }`,
      "",
      `You currently have ${analytics.holdingsCount ?? holdings.length} holdings.`,
      "",
      "How to understand this:",
      "Your profit or loss is the difference between current portfolio value and invested value. Your return percentage expresses that difference relative to the amount invested.",
      "",
      "Note: These figures reflect the latest data returned by FinPilot."
    ].join("\n");
  }
    // Specific stock buy/sell question
  const isBuyQuestion =
    /\b(buy|purchase|add more)\b/.test(q);

  const isSellQuestion =
    /\b(sell|exit|exit from)\b/.test(q);

  if (isBuyQuestion || isSellQuestion) {
    const matchedHolding = holdings.find(h =>
      q.includes(String(h.symbol || "").toLowerCase())
    );

    if (matchedHolding) {
      const action = isSellQuestion ? "selling" : "buying more";
      const decision = isSellQuestion ? "sell" : "buy";

      return [
        `📈 Let's evaluate ${matchedHolding.symbol}.`,
        "",
        `Your current holding: ${matchedHolding.quantity} shares.`,
        `Average purchase price: ${formatINR(matchedHolding.average_price)}.`,
        "",
        `Before deciding whether to ${decision}, consider:`,
        "1. Current market price and valuation.",
        "2. Company earnings and financial health.",
        "3. Your existing portfolio concentration.",
        "4. Your investment horizon and risk tolerance.",
        "",
        `Your current holding alone is not enough to determine whether ${action} is suitable.`,
        "I need current market data and company fundamentals to provide a meaningful analysis.",
        "",
        "I won't give you an unsupported buy or sell recommendation."
      ].join("\n");
    }

    return "Please specify the stock symbol you want to evaluate.";
  }
  // Portfolio holdings
  if (wantsHoldings) {
    if (!holdings.length) {
      return "Your portfolio currently has no holdings recorded.";
    }

    return [
      "📁 Your Current Holdings",
      "",
      ...holdings.map(h =>
        `${h.symbol}: ${h.quantity} shares, average purchase price ${formatINR(h.average_price)}`
      ),
      "",
      "Average purchase price is the recorded average cost per share. It is not necessarily the current market price."
    ].join("\n");
  }

  // Portfolio risk
  if (wantsRisk) {
    const risk = context.risk;

    if (!risk) {
      return "Portfolio risk data is currently unavailable. Please check the Risk Analysis section in FinPilot.";
    }

    const answer = [
      "⚠️ Your Portfolio Risk",
      "",
      `Risk level: ${risk.riskLevel || "Not available"}`,
      `Diversification score: ${risk.diversification ?? "Not available"}`,
      "",
      "Concentration:"
    ];

    if (
      Array.isArray(risk.concentration) &&
      risk.concentration.length
    ) {
      risk.concentration.forEach(item => {
        const percentage = Number(item.percentage);

        answer.push(
          `${item.symbol}: ${
            Number.isFinite(percentage)
              ? percentage.toFixed(2) + "%"
              : "Not available"
          }`
        );
      });
    } else {
      answer.push("Concentration details are unavailable.");
    }

    answer.push("", "Risk flags:");

    if (
      Array.isArray(risk.riskFlags) &&
      risk.riskFlags.length
    ) {
      risk.riskFlags.forEach(flag => {
        answer.push(`• ${flag}`);
      });
    } else {
      answer.push("No risk flags were returned by the risk service.");
    }

    answer.push(
      "",
      "Interpretation: Portfolio risk indicators describe exposure and concentration. They do not predict future returns."
    );

    return answer.join("\n");
  }

  // Portfolio recommendations
  if (
    q.includes("recommend") ||
    q.includes("suggestion")
  ) {
    const data = context.recommendations;

    if (!data) {
      return "Recommendation data is currently unavailable.";
    }

    return [
      "💡 FinPilot Recommendations",
      "",
      data.summary || "Here are the available portfolio observations:",
      "",
      ...(Array.isArray(data.recommendations)
        ? data.recommendations.map((r, i) =>
            `${i + 1}. ${r.title}\n${r.message}`
          )
        : []),
      "",
      "These are informational insights, not guaranteed investment outcomes."
    ].join("\n");
  }

  return null;
}

// ================= FINANCE MCQ QUESTIONS =================

const quizQuestions = [
  { topic: "pe ratio", question: "What does the P/E ratio compare?", options: ["Share price with earnings per share", "Revenue with total assets", "Debt with equity", "Dividend with book value"], answer: "A", explanation: "P/E = Market Price per Share / Earnings Per Share." },
  { topic: "pe ratio", question: "A share price is ₹300 and EPS is ₹15. What is its P/E?", options: ["10", "15", "20", "30"], answer: "C", explanation: "₹300 divided by ₹15 equals a P/E of 20." },
  { topic: "eps", question: "What does EPS measure?", options: ["Profit per outstanding share", "Revenue per employee", "Debt per share", "Dividend yield"], answer: "A", explanation: "EPS is the portion of company profit attributable to each outstanding share." },
  { topic: "eps", question: "Net profit is ₹50 lakh and shares outstanding are 10 lakh. EPS is:", options: ["₹2", "₹5", "₹10", "₹50"], answer: "B", explanation: "₹50 lakh divided by 10 lakh shares equals ₹5 per share." },
  { topic: "cagr", question: "What does CAGR represent?", options: ["Daily price change", "Compounded average annual growth rate", "Total dividend paid", "Maximum loss"], answer: "B", explanation: "CAGR expresses a smoothed compounded annual growth rate over a period." },
  { topic: "cagr", question: "An investment grows from ₹100 to ₹121 in two years. Approximate CAGR is:", options: ["5%", "10%", "15%", "21%"], answer: "B", explanation: "The annual compounded growth rate is 10%, because 100 × 1.1² = 121." },
  { topic: "volatility", question: "Volatility primarily measures:", options: ["Price/return fluctuations", "Company revenue", "Dividend frequency", "Number of shareholders"], answer: "A", explanation: "Volatility measures the dispersion of returns or price changes." },
  { topic: "volatility", question: "Higher historical volatility generally means:", options: ["No risk", "Greater variability in returns", "Guaranteed higher returns", "Guaranteed losses"], answer: "B", explanation: "Higher volatility indicates greater variability, not a guaranteed direction of return." },
  { topic: "diversification", question: "Diversification primarily helps reduce:", options: ["All market risk", "Concentration risk", "Inflation", "Tax liability"], answer: "B", explanation: "Spreading investments can reduce the impact of one holding, but cannot eliminate all risk." },
  { topic: "diversification", question: "A ₹20,000 holding in a ₹1,00,000 portfolio has what weight?", options: ["2%", "10%", "20%", "50%"], answer: "C", explanation: "Holding weight = 20,000 / 1,00,000 × 100 = 20%." },
  { topic: "drawdown", question: "Maximum drawdown measures:", options: ["Largest peak-to-trough decline", "Annual profit", "Dividend growth", "Average daily return"], answer: "A", explanation: "Maximum drawdown is the largest decline from a prior peak to a later trough." },
  { topic: "drawdown", question: "A portfolio falls from ₹2 lakh to ₹1.5 lakh. Drawdown is:", options: ["-10%", "-20%", "-25%", "-50%"], answer: "C", explanation: "(1.5 lakh − 2 lakh) / 2 lakh × 100 = -25%." },
  { topic: "market cap", question: "Market capitalization is calculated as:", options: ["Price × shares outstanding", "Profit / revenue", "Assets − liabilities", "EPS × dividend"], answer: "A", explanation: "Market capitalization is the market price per share multiplied by shares outstanding." },
  { topic: "market cap", question: "A company has 2 crore shares at ₹50 each. Market cap is:", options: ["₹10 crore", "₹50 crore", "₹100 crore", "₹200 crore"], answer: "C", explanation: "2 crore shares × ₹50 = ₹100 crore." },
  { topic: "dividend", question: "A dividend is:", options: ["A portion of profits distributed to eligible shareholders", "A mandatory bank fee", "A company's debt", "A stock exchange"], answer: "A", explanation: "A dividend is a distribution to eligible shareholders and is not guaranteed." },
  { topic: "dividend", question: "Annual dividend per share is ₹4 and share price is ₹100. Yield is:", options: ["2%", "4%", "10%", "25%"], answer: "B", explanation: "Dividend yield = ₹4 / ₹100 × 100 = 4%." },
  { topic: "sip", question: "An SIP is commonly used to:", options: ["Invest a fixed amount at regular intervals", "Guarantee returns", "Avoid all market risk", "Fix a stock price"], answer: "A", explanation: "A Systematic Investment Plan invests a set amount at regular intervals." },
  { topic: "sip", question: "At NAV ₹20, an investment of ₹1,000 buys how many units (before costs)?", options: ["20", "40", "50", "100"], answer: "C", explanation: "₹1,000 / ₹20 = 50 units." },
  { topic: "roe", question: "ROE measures profit relative to:", options: ["Shareholders' equity", "Total revenue", "Current liabilities", "Market price"], answer: "A", explanation: "ROE = Net Profit / Average Shareholders' Equity × 100." },
  { topic: "roe", question: "Net profit is ₹12 crore and average equity is ₹60 crore. ROE is:", options: ["5%", "12%", "20%", "50%"], answer: "C", explanation: "₹12 crore / ₹60 crore × 100 = 20%." },
  { topic: "roa", question: "ROA evaluates how efficiently a company uses:", options: ["Assets", "Only equity shares", "Dividends", "Market price"], answer: "A", explanation: "ROA compares net profit with average total assets." },
  { topic: "roa", question: "Profit is ₹5 crore and average assets are ₹100 crore. ROA is:", options: ["2%", "5%", "10%", "20%"], answer: "B", explanation: "₹5 crore / ₹100 crore × 100 = 5%." },
  { topic: "pb ratio", question: "P/B compares market price with:", options: ["Book value per share", "Earnings growth", "Dividend payout", "Operating cash flow"], answer: "A", explanation: "P/B = Market Price per Share / Book Value per Share." },
  { topic: "pb ratio", question: "Price per share is ₹150 and book value per share is ₹75. P/B is:", options: ["0.5", "1", "2", "3"], answer: "C", explanation: "₹150 / ₹75 = 2." },
  { topic: "debt to equity", question: "Debt-to-equity compares:", options: ["Total debt with shareholders' equity", "Revenue with profit", "Cash with inventory", "Price with EPS"], answer: "A", explanation: "Debt-to-equity = Total Debt / Shareholders' Equity." },
  { topic: "debt to equity", question: "Debt is ₹40 crore and equity is ₹80 crore. The ratio is:", options: ["0.25", "0.5", "1.5", "2"], answer: "B", explanation: "₹40 crore / ₹80 crore = 0.5." },
  { topic: "current ratio", question: "Current ratio is a measure of:", options: ["Short-term liquidity", "Long-term share price growth", "Market sentiment", "Dividend stability"], answer: "A", explanation: "It compares current assets with current liabilities." },
  { topic: "current ratio", question: "Current assets are ₹90 crore and current liabilities ₹45 crore. Ratio:", options: ["0.5", "1", "2", "4"], answer: "C", explanation: "₹90 crore / ₹45 crore = 2." },
  { topic: "quick ratio", question: "Quick ratio generally excludes:", options: ["Cash", "Receivables", "Inventory", "Bank balances"], answer: "C", explanation: "Quick ratio excludes inventory and commonly prepaid expenses from current assets." },
  { topic: "quick ratio", question: "Current assets ₹100 crore include inventory ₹30 crore and prepaid expenses ₹10 crore. Current liabilities ₹30 crore. Quick ratio:", options: ["1", "2", "3", "4"], answer: "B", explanation: "(100 − 30 − 10) / 30 = 2." },
  { topic: "gross margin", question: "Gross margin is calculated using:", options: ["Revenue and cost of goods/services", "Net profit and equity", "Debt and assets", "Share price and EPS"], answer: "A", explanation: "Gross margin = (Revenue − direct costs) / Revenue × 100." },
  { topic: "gross margin", question: "Revenue is ₹200 crore and direct costs ₹120 crore. Gross margin:", options: ["20%", "30%", "40%", "60%"], answer: "C", explanation: "Gross profit is ₹80 crore; ₹80 / ₹200 × 100 = 40%." },
  { topic: "operating margin", question: "Operating margin uses:", options: ["Operating profit divided by revenue", "Net debt divided by equity", "Dividend divided by price", "Assets divided by liabilities"], answer: "A", explanation: "Operating margin measures operating profit as a percentage of revenue." },
  { topic: "operating margin", question: "Operating profit is ₹18 crore on revenue ₹120 crore. Margin:", options: ["10%", "12%", "15%", "18%"], answer: "C", explanation: "₹18 / ₹120 × 100 = 15%." },
  { topic: "net profit margin", question: "Net profit margin measures:", options: ["Net profit as a share of revenue", "Revenue as a share of assets", "Debt as a share of equity", "Dividend as a share of price"], answer: "A", explanation: "Net profit margin = Net Profit / Revenue × 100." },
  { topic: "net profit margin", question: "Net profit is ₹9 crore on revenue ₹150 crore. Margin:", options: ["3%", "6%", "9%", "15%"], answer: "B", explanation: "₹9 / ₹150 × 100 = 6%." },
  { topic: "free cash flow", question: "A common FCF calculation is:", options: ["Operating cash flow − capital expenditure", "Revenue − dividends", "Assets − liabilities", "Profit × share price"], answer: "A", explanation: "Free cash flow = Cash Flow from Operations − Capital Expenditure." },
  { topic: "free cash flow", question: "Operating cash flow is ₹45 crore and capex ₹17 crore. FCF:", options: ["₹17 crore", "₹28 crore", "₹45 crore", "₹62 crore"], answer: "B", explanation: "₹45 crore − ₹17 crore = ₹28 crore." },
  { topic: "working capital", question: "Working capital equals:", options: ["Current assets − current liabilities", "Total assets − total debt", "Revenue − tax", "Cash × inventory"], answer: "A", explanation: "Working capital indicates the short-term operating liquidity cushion." },
  { topic: "working capital", question: "Current assets ₹75 crore and current liabilities ₹55 crore. Working capital:", options: ["₹10 crore", "₹20 crore", "₹55 crore", "₹130 crore"], answer: "B", explanation: "₹75 crore − ₹55 crore = ₹20 crore." },
  { topic: "book value", question: "Book value per share is based primarily on:", options: ["Accounting equity attributable to ordinary shareholders", "Market sentiment", "Daily trading volume", "Annual dividend yield"], answer: "A", explanation: "Book value per share divides relevant shareholders' equity by shares outstanding." },
  { topic: "book value", question: "Equity attributable to ordinary shareholders is ₹300 crore across 60 crore shares. BVPS:", options: ["₹2", "₹5", "₹10", "₹20"], answer: "B", explanation: "₹300 crore / 60 crore shares = ₹5 per share." },
  { topic: "intrinsic value", question: "Intrinsic value is best described as:", options: ["An estimate based on value drivers and assumptions", "The guaranteed future market price", "Always equal to book value", "The previous closing price"], answer: "A", explanation: "Intrinsic value is an estimate, often based on expected future cash flows and assumptions." },
  { topic: "intrinsic value", question: "A discounted cash-flow model primarily discounts:", options: ["Expected future cash flows", "Past share prices only", "Number of shareholders", "Dividend dates"], answer: "A", explanation: "DCF estimates value by discounting expected future cash flows to present value." },
  { topic: "dividend payout ratio", question: "Dividend payout ratio measures:", options: ["Dividends as a proportion of earnings", "Debt as a proportion of assets", "Price as a proportion of EPS", "Cash as a proportion of inventory"], answer: "A", explanation: "Payout ratio = Dividends / Net Income × 100." },
  { topic: "dividend payout ratio", question: "Dividends are ₹25 crore and net income ₹100 crore. Payout ratio:", options: ["10%", "20%", "25%", "40%"], answer: "C", explanation: "₹25 / ₹100 × 100 = 25%." },
  { topic: "beta", question: "Beta estimates a security's historical sensitivity to:", options: ["Benchmark market returns", "Company revenue", "Dividend dates", "Book value"], answer: "A", explanation: "Beta is based on covariance of security returns with market returns relative to market variance." },
  { topic: "beta", question: "A beta of 1.3 historically suggests the security:", options: ["Had greater sensitivity to benchmark movements", "Has no risk", "Must rise 30% daily", "Guarantees 30% extra return"], answer: "A", explanation: "A beta above 1 indicates higher historical sensitivity to benchmark movements in the chosen period." },
  { topic: "alpha", question: "Alpha is commonly used to describe:", options: ["Return relative to a benchmark or model expectation", "Total debt", "Dividend frequency", "Share count"], answer: "A", explanation: "Alpha depends on the benchmark and risk model used." },
  { topic: "alpha", question: "A portfolio returns 11%, while a chosen model expects 8%. Simple excess return:", options: ["1 percentage point", "2 percentage points", "3 percentage points", "19 percentage points"], answer: "C", explanation: "11% − 8% = 3 percentage points; this is a simplified excess-return illustration." },
  { topic: "sharpe ratio", question: "Sharpe ratio relates excess return to:", options: ["Return volatility", "Market capitalization", "Dividend payout", "Trading volume"], answer: "A", explanation: "Sharpe ratio = (Portfolio Return − Risk-Free Rate) / Standard Deviation of Returns." },
  { topic: "sharpe ratio", question: "Return is 10%, risk-free rate 4%, volatility 6%. Sharpe ratio:", options: ["0.5", "1.0", "1.5", "2.0"], answer: "B", explanation: "(10% − 4%) / 6% = 1.0." },
  { topic: "mutual fund", question: "A mutual fund pools money from:", options: ["Multiple investors", "Only company founders", "Only banks", "Stock exchanges"], answer: "A", explanation: "A mutual fund pools investor money and invests according to its scheme objective." },
  { topic: "mutual fund", question: "NAV generally represents:", options: ["Per-unit net asset value of a fund", "Guaranteed market price", "Annual dividend rate", "Fund manager salary"], answer: "A", explanation: "NAV is the per-unit value of a fund's net assets, calculated under applicable rules." },
  { topic: "etf", question: "ETF units are generally:", options: ["Traded on a stock exchange", "Redeemable only once every ten years", "Guaranteed to track perfectly", "Always risk-free"], answer: "A", explanation: "Exchange-traded fund units trade on exchanges during market hours." },
  { topic: "etf", question: "A key ETF consideration is:", options: ["Tracking difference and liquidity", "Guaranteed returns", "No market price movement", "No expense ratio"], answer: "A", explanation: "Investors should consider liquidity, expenses and how closely the ETF tracks its benchmark." },
  { topic: "bond", question: "A bond represents:", options: ["A debt obligation of an issuer", "Ownership in a mutual fund only", "A guaranteed stock dividend", "A commodity contract"], answer: "A", explanation: "A bond issuer borrows money and agrees to payments under the bond terms." },
  { topic: "bond", question: "When market interest rates rise, existing fixed-rate bond prices generally:", options: ["Fall", "Rise always", "Remain fixed", "Become zero"], answer: "A", explanation: "Existing fixed coupons become less attractive relative to new higher-yielding bonds, so prices generally fall." },
  { topic: "ipo", question: "IPO stands for:", options: ["Initial Public Offering", "International Price Option", "Investor Portfolio Order", "Indexed Profit Output"], answer: "A", explanation: "An IPO is a company's offer of shares to public investors, commonly associated with listing." },
  { topic: "ipo", question: "An IPO investor should review:", options: ["Offer documents, valuation, risks and use of proceeds", "Only social media rumours", "Only the opening-day prediction", "Guaranteed listing gains"], answer: "A", explanation: "Offer documents describe the business, financials, risks, offer details and use of proceeds." }
];

// ================= LESSON MATCHING =================

function findLessonKey(q) {
  const text = String(q || "").toLowerCase();
  const aliases = {
  "pe ratio": [
    "pe ratio",
    "price earnings",
    "price to earnings",
    "p e ratio"
  ],
  "eps": [
    "eps",
    "earnings per share"
  ],
  "cagr": [
    "cagr",
    "compound annual growth"
  ],
  "volatility": [
    "volatility",
    "volatile"
  ],
  "diversification": [
    "diversification",
    "diversify"
  ],
  "drawdown": [
    "drawdown",
    "maximum drawdown"
  ],
  "market cap": [
    "market cap",
    "market capitalization",
    "market capitalisation"
  ],
  "dividend": [
    "dividend",
    "dividend yield"
  ],
  "sip": [
    "sip",
    "systematic investment plan"
  ],
  "roe": [
    "roe",
    "return on equity"
  ],
  "roa": [
    "roa",
    "return on assets"
  ],
  "pb ratio": [
    "pb ratio",
    "p b ratio",
    "price to book",
    "price book"
  ],
  "debt to equity": [
    "debt to equity",
    "debt equity",
    "d e ratio"
  ],
  "current ratio": [
    "current ratio"
  ],
  "quick ratio": [
    "quick ratio"
  ],
  "gross margin": [
    "gross margin",
    "gross profit margin"
  ],
  "operating margin": [
    "operating margin",
    "operating profit margin"
  ],
  "net profit margin": [
    "net profit margin",
    "net margin"
  ],
  "free cash flow": [
    "free cash flow",
    "fcf"
  ],
  "working capital": [
    "working capital"
  ],
  "book value": [
    "book value",
    "book value per share",
    "bvps"
  ],
  "intrinsic value": [
    "intrinsic value",
    "discounted cash flow",
    "dcf"
  ],
  "dividend payout ratio": [
    "dividend payout ratio",
    "payout ratio"
  ],
  "beta": [
    "beta"
  ],
  "alpha": [
    "alpha"
  ],
  "sharpe ratio": [
    "sharpe ratio",
    "sharpe"
  ],
  "mutual fund": [
    "mutual fund",
    "mutual funds"
  ],
  "etf": [
    "etf",
    "exchange traded fund"
  ],
  "bond": [
    "bond",
    "bonds"
  ],
  "ipo": [
    "ipo",
    "initial public offering"
  ]
};

  for (const [key, terms] of Object.entries(aliases)) {
    for (const term of terms) {
      if (text.includes(term)) return key;
    }
  }

  if (/(^|\s)pe($|\s)/.test(text)) return "pe ratio";
  return null;
}

// ================= STOCK INTELLIGENCE =================

function findStockSymbol(question, context = {}) {
  const rawText = String(question || "");
  const text = rawText.toUpperCase();

  // Check portfolio holdings first
  const holdings = Array.isArray(context.holdings)
    ? context.holdings
    : [];

  const holding = holdings.find((item) =>
    text.includes(String(item.symbol || "").toUpperCase())
  );

  if (holding) {
    return String(holding.symbol).toUpperCase();
  }

  // Recognize common company names
  const companyAliases = {
    "HDFC BANK": "HDFCBANK",
    "HDFC": "HDFCBANK",
    "ICICI BANK": "ICICIBANK",
    "STATE BANK OF INDIA": "SBIN",
    "SBI": "SBIN",
    "RELIANCE INDUSTRIES": "RELIANCE",
    "RELIANCE": "RELIANCE",
    "INFOSYS": "INFY",
    "TCS": "TCS"
  };

  for (const [name, symbol] of Object.entries(companyAliases)) {
    if (text.includes(name)) {
      return symbol;
    }
  }

  // Detect explicitly mentioned NSE symbols
  const matches = rawText.match(/\b[A-Z][A-Z0-9&-]{1,14}\b/g) || [];

  const ignored = new Set([
    "WHY", "WHAT", "HOW", "DID", "THE", "FOR",
    "AND", "CAN", "YOU", "MY", "IS", "IT",
    "NEWS", "STOCK", "MARKET", "BUY", "SELL",
    "TODAY", "LATEST", "EXPLAIN",
    "ROE", "ROA", "EPS", "CAGR", "FCF", "DCF",
    "ETF", "IPO", "NAV", "BVPS", "PE", "PB",
    "SIP", "EBITDA", "PAT", "FY", "INR", "USD"
  ]);

  return matches.find((symbol) => !ignored.has(symbol)) || null;
}


function buildIntelligenceAnswer(data, question = "") {
  if (!data) {
    return "I couldn't retrieve stock intelligence right now.";
  }

  const q = String(question).toLowerCase();
  const reasoning = data.reasoningAnalysis || {};
  const movement = data.priceMovement || {};
  const event = data.topEvent || {};

  // 1. Financial results questions
  const wantsFinancialResults =
    /\b(results|result|revenue|profit|earnings|ebitda|pat|quarterly|financial performance)\b/i.test(q);

  if (wantsFinancialResults) {
    const resultsEvent = (data.news || []).find(
      item => item.structuredFinancialResults
    );

    const results =
      resultsEvent?.structuredFinancialResults ||
      event.structuredFinancialResults;

    if (!results) {
      return `I couldn't find structured financial results for ${data.symbol} in the available announcements.`;
    }

    const formatMetric = (label, metric) => {
      if (!metric || !Number.isFinite(Number(metric.value))) {
        return `${label}: Not available`;
      }

      return `${label}: ₹${Number(metric.value).toLocaleString("en-IN")} crore (YoY ${metric.growthYoY >= 0 ? "+" : ""}${metric.growthYoY}%)`;
    };

    return [
      `📊 ${data.symbol} — ${results.period} Financial Results`,
      `Reporting basis: ${results.basis}`,
      "",
      formatMetric("Revenue", results.revenue),
      formatMetric("EBITDA", results.ebitda),
      formatMetric("PAT", results.pat),
      "",
      "These figures are taken from the company's results announcement.",
      "Note: Strong growth in revenue or profit does not automatically mean the stock is undervalued."
    ].join("\n");
  }

  // 2. Why did the stock move?
  const lines = [
    `${data.symbol} Stock Movement`,
    "",
    reasoning.whatHappened ||
      data.movementSummary ||
      "Price movement information is unavailable.",
    "",
    `Market comparison: ${reasoning.marketSignal || "Unavailable"}`,
    `Company/sector comparison: ${reasoning.companySignal || "Unavailable"}`,
  ];

  if (event.title || event.displayTitle) {
    lines.push(
      "",
      `Relevant announcement: ${event.displayTitle || event.title}`,
      `Impact classification: ${event.impact || "Unclassified"}`,
      `Date: ${event.publishedAt || event.date || "Unavailable"}`
    );
  } else {
    lines.push(
      "",
      `News signal: ${reasoning.newsSignal || "No verified announcement identified."}`
    );
  }

  lines.push(
    "",
    `Confidence: ${reasoning.confidence || data.confidence || "LOW"}`,
    "",
    "These are observed signals, not proof that an announcement caused the price movement. This is not a buy/sell recommendation."
  );

  return lines.join("\n");
}




async function buildBuySellAssessment(data, context, symbol, question) {
  const holding = (context.holdings || []).find(
    h => String(h.symbol || "").toUpperCase() === symbol
  );

  const risk = context.risk || {};
  const market = data.market || {};
  const event = data.topEvent || {};

  const fundamentals = await getFundamentals(symbol);
  const m = fundamentals.metrics || {};
  const peers = fundamentals.peerComparison || {};
  const actions = fundamentals.corporateActions || {};

  const num = value => {
    if (value === null || value === undefined || value === "") return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  };

  const pe = num(m.trailingPE);
  const forwardPE = num(m.forwardPE);
  const pb = num(m.priceToBook);
  const roe = num(m.roe);
  const margin = num(m.profitMargin);
  const operatingMargin = num(m.operatingMargin);
  const revenueGrowth = num(m.revenueGrowth);
  const earningsGrowth = num(m.earningsGrowth);
  const debtToEquity = num(m.debtToEquity);
  const currentPrice = num(m.currentPrice);
  const marketPrice = num(market.price);

  const peerPE = num(peers.medianPE);
  const peerROE = num(peers.medianROE);

  const text = String(question || "").toLowerCase();

  let intent = "GENERAL_ASSESSMENT";

  if (/\b(add more|increase my position|buy more|purchase|buy)\b/.test(text)) {
    intent = "BUY";
  } else if (/\b(sell|exit|reduce|book profit|trim)\b/.test(text)) {
    intent = "SELL";
  } else if (/\b(hold|keep|continue holding|retain)\b/.test(text)) {
    intent = "HOLD";
  }

  const classification = fundamentals.classification || {};
  const sectorText = [
    classification.macro_sector,
    classification.sector,
    classification.industry,
    classification.basic_industry,
  ].filter(Boolean).join(" ").toLowerCase();

  let sectorType = "GENERAL";

  if (/bank|financial|finance|lending|nbfc/.test(sectorText)) {
    sectorType = "BANKING";
  } else if (/information technology|software|it services/.test(sectorText)) {
    sectorType = "IT";
  } else if (/pharma|pharmaceutical|healthcare/.test(sectorText)) {
    sectorType = "PHARMA";
  } else if (/automobile|auto ancill|auto parts/.test(sectorText)) {
    sectorType = "AUTO";
  } else if (/fmcg|consumer staples|personal care|food products/.test(sectorText)) {
    sectorType = "FMCG";
  }

  const priceDifference =
    currentPrice !== null && marketPrice !== null && marketPrice > 0
      ? Math.abs((currentPrice - marketPrice) / marketPrice) * 100
      : null;

  const priceVerified =
    currentPrice !== null &&
    (priceDifference === null || priceDifference <= 10);

  const peerAvailable =
    peers.status === "AVAILABLE" &&
    peerPE !== null &&
    peerPE > 0;

  const valuationVsPeers =
    peerAvailable && pe !== null && pe > 0
      ? ((pe / peerPE) - 1) * 100
      : null;

  const concentration = risk.concentration?.find(
    item => String(item.symbol || "").toUpperCase() === symbol
  );

  const concentrationPct = num(concentration?.percentage);

  const highPortfolioRisk =
    String(risk.riskLevel || "").toUpperCase() === "HIGH";

  const highConcentration =
    concentrationPct !== null && concentrationPct >= 25;

  const strongROE = roe !== null && roe >= 0.15;
  const weakROE = roe !== null && roe < 0.05;

  const positiveGrowth =
    revenueGrowth !== null &&
    earningsGrowth !== null &&
    revenueGrowth > 0 &&
    earningsGrowth > 0;

  const negativeGrowth =
    (revenueGrowth !== null && revenueGrowth < -0.05) ||
    (earningsGrowth !== null && earningsGrowth < -0.10);

  const reasonablePeerValuation =
    valuationVsPeers !== null &&
    valuationVsPeers <= 15;

  const expensiveVsPeers =
    valuationVsPeers !== null &&
    valuationVsPeers >= 35;

  const missing = [];

  if (pe === null) missing.push("Trailing P/E");
  if (roe === null) missing.push("ROE");
  if (revenueGrowth === null) missing.push("Revenue growth");
  if (earningsGrowth === null) missing.push("Earnings growth");
  if (!priceVerified) missing.push("Comparable market price");
  if (!peerAvailable) missing.push("Reliable same-industry peer valuation");

  const bankMetricsMissing =
    sectorType === "BANKING"
      ? ["NIM", "Gross NPA", "Net NPA", "CASA", "Capital adequacy"]
      : [];

  const nonBankMetricsMissing =
    sectorType !== "BANKING" && debtToEquity === null
      ? ["Debt/equity"]
      : [];

  const sectorSignals = [];

  if (sectorType === "BANKING") {
    sectorSignals.push(
      "Banking assessment uses ROE, P/E and P/B where available.",
      "Debt/equity and current ratio are not used as ordinary-company health tests for banks."
    );
  } else if (sectorType === "IT") {
    sectorSignals.push(
      "IT assessment considers ROE, operating margin, revenue growth and peer valuation."
    );
  } else if (sectorType === "PHARMA") {
    sectorSignals.push(
      "Pharma assessment considers profitability, growth and peer valuation. Drug approvals and pipeline data are not currently included."
    );
  } else if (sectorType === "AUTO") {
    sectorSignals.push(
      "Auto assessment considers profitability, growth, leverage and peer valuation. Vehicle volumes and order-book data are not currently included."
    );
  } else if (sectorType === "FMCG") {
    sectorSignals.push(
      "FMCG assessment considers profitability, growth and peer valuation."
    );
  }

  let recommendation = "WAIT";
  let confidence = "LOW";
  let explanation =
    "There is not enough verified evidence to support a trade decision.";

  const hasCoreData =
    priceVerified &&
    pe !== null &&
    roe !== null &&
    revenueGrowth !== null &&
    earningsGrowth !== null;

  if (hasCoreData) {
    if (
      weakROE &&
      negativeGrowth &&
      (margin === null || margin <= 0)
    ) {
      recommendation = "SELL";
      confidence = "MEDIUM";
      explanation =
        "Profitability and growth indicators are both deteriorating. Reassess the investment thesis and consider whether the position should be exited.";
    } else if (
      negativeGrowth &&
      (weakROE || expensiveVsPeers)
    ) {
      recommendation = "REDUCE";
      confidence = "MEDIUM";
      explanation =
        "Weakening growth is accompanied by weak profitability or a valuation premium to peers. Reducing exposure may be worth considering.";
    } else {
      let positiveSignals = 0;

      if (strongROE) positiveSignals++;
      if (positiveGrowth) positiveSignals++;

      if (sectorType === "BANKING") {
        if (pb !== null && peers.medianPE !== null) positiveSignals++;
      } else {
        if (margin !== null && margin >= 0.10) positiveSignals++;
        if (debtToEquity !== null && debtToEquity < 50) positiveSignals++;
      }

      if (reasonablePeerValuation) positiveSignals++;

      if (
        positiveSignals >= 3 &&
        !negativeGrowth &&
        !highPortfolioRisk &&
        !highConcentration &&
        (peerAvailable || sectorType === "BANKING")
      ) {
        recommendation = "BUY";
        confidence = "MEDIUM";
        explanation =
          "Several fundamental indicators are supportive. The valuation screen is not showing a major premium to available peers. Review your time horizon and risk before investing.";
      } else if (
        !negativeGrowth &&
        !weakROE &&
        !expensiveVsPeers
      ) {
        recommendation = "HOLD";
        confidence = "MEDIUM";
        explanation =
          "The available fundamentals do not show a clear deterioration, but they are not strong enough for a BUY signal. Holding while monitoring results and valuation may be reasonable.";
      }
    }
  }

  if (!priceVerified) {
    recommendation = "WAIT";
    confidence = "LOW";
    explanation =
      "Yahoo Finance and TejHQ prices cannot be reliably reconciled. Verify the date, symbol and corporate actions before acting.";
  }

  if (actions.status !== "AVAILABLE") {
    recommendation = "WAIT";
    confidence = "LOW";
    explanation =
      "Corporate-action history could not be verified. Wait until the share-price and cost-basis history can be checked.";
  }

  if (actions.requiresPurchaseDateCheck && !holding?.purchase_date) {
    if (holding) {
      explanation +=
        " A split, bonus or other share-basis event exists in the corporate-action history, but your holding has no purchase date. Your adjusted cost basis cannot yet be confirmed.";
    }
  }

  if (highPortfolioRisk || highConcentration) {
    if (recommendation === "BUY") {
      recommendation = "HOLD";
      explanation =
        "The company signals are positive, but portfolio risk or concentration argues against adding more at this time.";
    }
  }

  const lines = [
    `📊 ${symbol} — FinPilot Investment Assessment`,
    "",
    `Recommendation: ${recommendation}`,
    `Question intent: ${intent}`,
    `Confidence: ${confidence}`,
    explanation,
    "",
    `Sector classification: ${sectorType}`,
    "",
    "FUNDAMENTALS — YAHOO FINANCE",
    `Price: ${currentPrice !== null ? "₹" + currentPrice : "Unavailable"}`,
    `Trailing P/E: ${pe ?? "Unavailable"}`,
    `Forward P/E: ${forwardPE ?? "Unavailable"}`,
    `P/B: ${pb ?? "Unavailable"}`,
    `ROE: ${roe !== null ? (roe * 100).toFixed(2) + "%" : "Unavailable"}`,
    `Profit margin: ${margin !== null ? (margin * 100).toFixed(2) + "%" : "Unavailable"}`,
    `Operating margin: ${operatingMargin !== null ? (operatingMargin * 100).toFixed(2) + "%" : "Unavailable"}`,
    `Revenue growth: ${revenueGrowth !== null ? (revenueGrowth * 100).toFixed(2) + "%" : "Unavailable"}`,
    `Earnings growth: ${earningsGrowth !== null ? (earningsGrowth * 100).toFixed(2) + "%" : "Unavailable"}`,
    `Debt/equity (Yahoo reported): ${debtToEquity ?? "Unavailable"}`,
    "",
    "PEER VALUATION",
    `Peer comparison: ${peers.status || "Unavailable"}`,
    `Peers evaluated: ${peers.peerCount ?? 0}`,
    `Peer median P/E: ${peerPE ?? "Unavailable"}`,
    `Stock P/E difference vs peers: ${valuationVsPeers !== null ? valuationVsPeers.toFixed(2) + "%" : "Unavailable"}`,
    "",
    "CORPORATE ACTION VALIDATION",
    `Action history: ${actions.status || "Unavailable"}`,
    `Share-basis events found: ${actions.shareBasisActions?.length ?? 0}`,
  ];

  for (const action of (actions.shareBasisActions || []).slice(0, 5)) {
    lines.push(
      `• ${action.type} — ${action.exDate} ${action.description || ""}`
    );
  }

  lines.push(
    "",
    "SECTOR-SPECIFIC NOTES",
    ...sectorSignals,
    "",
    "PORTFOLIO",
    `Shares held: ${num(holding?.quantity) ?? "Not held"}`,
    `Average purchase price: ${num(holding?.average_price) !== null ? "₹" + holding.average_price : "Unavailable"}`,
    `Concentration: ${concentrationPct !== null ? concentrationPct.toFixed(2) + "%" : "Unavailable"}`,
    "",
    "PRICE CROSS-CHECK",
    `TejHQ EOD price: ${marketPrice !== null ? "₹" + marketPrice : "Unavailable"}`,
    `Yahoo / TejHQ difference: ${priceDifference !== null ? priceDifference.toFixed(2) + "%" : "Unavailable"}`,
    `TejHQ date: ${market.dataDate || "Unavailable"}`,
    "",
    "LIMITATIONS",
    "This is a rule-based screening result, not a guaranteed prediction.",
    "Peer comparison is only meaningful when enough correctly classified peers return valid data.",
    "Corporate-action history does not prove your personal adjusted cost basis without your purchase date.",
    "Bank-specific NIM, NPA, CASA and capital adequacy data are not yet integrated."
  );

  if (bankMetricsMissing.length) {
    lines.push(
      "",
      "BANKING METRICS STILL NEEDED",
      ...bankMetricsMissing.map(item => `• ${item}`)
    );
  }

  if (nonBankMetricsMissing.length) {
    lines.push(
      "",
      "OTHER MISSING METRICS",
      ...nonBankMetricsMissing.map(item => `• ${item}`)
    );
  }

  if (missing.length) {
    lines.push(
      "",
      "DATA GAPS",
      ...missing.map(item => `• ${item}`)
    );
  }

  if (intent === "SELL" && recommendation === "HOLD") {
    lines.push(
      "",
      "SELL QUESTION:",
      "The current screening does not identify a strong sell trigger. Review your investment thesis, valuation and risk tolerance before deciding."
    );
  }

  if (intent === "BUY" && recommendation !== "BUY") {
    lines.push(
      "",
      "BUY QUESTION:",
      "The current evidence does not support adding shares under the screening rules."
    );
  }

  return lines.join("\n");
}







async function getChatStockIntelligence(symbol) {
  // Lazy loading avoids a circular-import initialization problem.
  const {
    getStockIntelligence
  } = require("./services/intelligenceService");

  return getStockIntelligence(symbol);
}
// ================= MAIN FINPILOT FUNCTION =================

async function askFinPilot(
  question,
  portfolioContext = {},
  history = []
) {
  const q = String(question || "")
    .trim()
    .toLowerCase()
    .replace(/\bp\s*\/\s*e\b/g, "pe")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const context = portfolioContext || {};

  history = Array.isArray(history) ? history : [];

  if (!q) {
    return "Please ask me a question. I'm here to help you learn finance and understand your portfolio.";
  }

  // Normalize history roles and message text
  const safeHistory = history.map(message => ({
    role:
      message.role === "ai" || message.role === "assistant"
        ? "assistant"
        : "user",
    text: getMessageText(message)
  }));

  const previousAssistant = getPreviousAssistantMessage(safeHistory);
  const previousText = getMessageText(previousAssistant);

  // Greeting
  if (/^(hi|hello|hey|hii|good morning|good evening)$/.test(q)) {
    return [
      "Hello! 👋 Welcome to FinPilot Teacher Mode.",
      "",
      "I'm your personal financial learning assistant. I can teach you financial concepts, explain formulas, analyse your portfolio and help you practise with quizzes.",
      "",
      "What would you like to learn today?"
    ].join("\n");
  }

  // Find the most recent quiz in the conversation
  const previousQuiz = [...safeHistory]
    .reverse()
    .find(message =>
      message.role === "assistant" &&
      getMessageText(message).includes("Finance Practice Question")
    );

  // Evaluate an answer to the previous MCQ
  if (previousQuiz && /^[abcd]$/i.test(q)) {
    const quizText = getMessageText(previousQuiz);

    const matchedQuiz = quizQuestions.find(item =>
      quizText.includes(item.question)
    );

    if (matchedQuiz) {
      const selectedAnswer = q.toUpperCase();
      const isCorrect = selectedAnswer === matchedQuiz.answer;

      if (isCorrect) {
        return [
          "🎉 Correct!",
          "",
          matchedQuiz.explanation,
          "",
          "Would you like another question?"
        ].join("\n");
      }

      return [
        "❌ Not quite!",
        `The correct answer is ${matchedQuiz.answer}.`,
        "",
        matchedQuiz.explanation,
        "",
        "Would you like another question?"
      ].join("\n");
    }
  }

  // Handle no after a lesson or quiz
  if (
    /^(no|nope|nah|not now)$/.test(q) &&
    (
      previousText.includes("Would you like a practice question") ||
      previousText.includes("Would you like another question")
    )
  ) {
    return "No problem! 😊 Ask me another finance question whenever you're ready.";
  }

  // Explicit quiz request
  const wantsQuiz =
    q.includes("quiz") ||
    q.includes("mcq") ||
    q.includes("test me") ||
    q.includes("practice questions");

  // Yes after a lesson or quiz
  const wantsPractice =
    /^(yes|y|yeah|sure|ok|okay|lets do it)$/.test(q) &&
    (
      previousText.includes("Would you like a practice question") ||
      previousText.includes("Would you like another question")
    );

  // Generate a topic-specific question after a lesson
  if (wantsPractice || wantsQuiz) {
    let selectedQuestions = quizQuestions;

    const requestedTopic = wantsPractice
      ? findLessonKey(previousText.toLowerCase().replace(/[^\w\s]/g, " "))
      : findLessonKey(q);

    if (requestedTopic) {
      const topicQuestions = quizQuestions.filter(
        item => item.topic === requestedTopic
      );

      if (topicQuestions.length) {
        selectedQuestions = topicQuestions;
      }
    }

    const item = selectedQuestions[
      Math.floor(Math.random() * selectedQuestions.length)
    ];

    return [
      "📝 Finance Practice Question",
      "",
      item.question,
      "",
      ...item.options.map((option, index) =>
        `${"ABCD"[index]}. ${option}`
      ),
      "",
      "Reply with A, B, C or D."
    ].join("\n");
  }

  // ================= STOCK INTELLIGENCE QUESTIONS =================

const stockSymbol = findStockSymbol(question, context);
console.log("CHAT QUESTION:", question);
console.log("DETECTED STOCK:", stockSymbol);
const intelligenceKeywords =
  /\b(why|movement|moved|moving|news|announcement|contract|order|agreement|earnings|financial|results|result|quarterly|quarter|revenue|profit|profitability|analysis|analyze|happened|performance|price|signal|event|latest|buy|purchase|sell|exit|hold|invest|investment)\b/i;

if (stockSymbol && intelligenceKeywords.test(question)) {
  try {
    const intelligence =
      await getChatStockIntelligence(stockSymbol);

    if (intelligence) {
  const isBuySellQuestion =
  /\b(buy|purchase|add more|sell|exit|hold|holding|keep|retain|reduce|trim|worth buying|should i|what should i do)\b/i.test(question);

  if (isBuySellQuestion) {
    return buildBuySellAssessment(
      intelligence,
      context,
      stockSymbol,
      question
    );
  }

  return buildIntelligenceAnswer(intelligence, question);
}

    return `I couldn't retrieve intelligence for ${stockSymbol}. Please try again.`;

  } catch (error) {
    console.error(
      "Chatbot intelligence error:",
      error.message
    );

    return `Stock intelligence for ${stockSymbol} is temporarily unavailable. Please try again.`;
  }
}

// ================= PORTFOLIO QUESTIONS =================

const portfolioAnswer = getPortfolioAnswer(q, context);
if (portfolioAnswer) {
  return portfolioAnswer;
}
  // Show available Teacher Mode topics.
  if (/\b(topics|what can i learn|list lessons|finance lessons)\b/.test(q)) {
    return [
      "📚 FinPilot Teacher Mode — 30 Topics",
      "",
      ...Object.values(lessons).map((lesson, index) =>
        `${index + 1}. ${lesson.title}`
      ),
      "",
      `Practice bank: ${quizQuestions.length} MCQs across ${Object.keys(lessons).length} topics.`,
      "Ask: Explain P/E ratio, teach me about ROE, or quiz me on bonds."
    ].join("\n");
  }

  // Financial lessons
  const lessonKey = findLessonKey(q);

  if (lessonKey) {
    const lesson = lessons[lessonKey];

    return [
      `📘 ${lesson.title}`,
      "",
      `1. Meaning\n${lesson.meaning}`,
      "",
      `2. Formula\n${lesson.formula}`,
      "",
      `3. Example\n${lesson.example}`,
      "",
      `4. Remember\n${lesson.takeaway}`,
      "",
      "Would you like a practice question on this topic?"
    ].join("\n");
  }

  if (portfolioAnswer) {
    return portfolioAnswer;
  }

  // Individual holding lookup
  const holding = (context.holdings || []).find(h =>
    q.includes(String(h.symbol || "").toLowerCase())
  );

  if (holding) {
    return [
      `📈 Let's understand ${holding.symbol}.`,
      "",
      `You currently hold ${holding.quantity} shares.`,
      `Your recorded average purchase price is ${formatINR(holding.average_price)} per share.`,
      "",
      "This tells us your recorded position and average cost. To evaluate the stock properly, we also need current price, historical performance, company fundamentals and relevant market information.",
      "",
      "I can explain these indicators, but I won't invent market data or make a guaranteed buy/sell prediction."
    ].join("\n");
  }

  // General stock market questions
  if (
    q.includes("stock") ||
    q.includes("market") ||
    q.includes("invest") ||
    q.includes("buy") ||
    q.includes("sell")
  ) {
    return [
      "Let's analyse this carefully.",
      "",
      "A stock investment should be evaluated using:",
      "",
      "1. Company fundamentals — revenue, profit and debt.",
      "2. Valuation — P/E, P/B and EPS.",
      "3. Performance — historical price movement and returns.",
      "4. Risk — volatility and potential losses.",
      "5. Market conditions — sector and broader market trends.",
      "",
      "I can explain each factor or analyse a stock using data available in FinPilot. I won't make unsupported buy/sell predictions."
    ].join("\n");
  }

  // Default response
  return [
    "I'm FinPilot, your financial teacher. 😊",
    "",
    "I can help you with:",
    "• Financial concepts and formulas",
    "• Stocks and stock market basics",
    "• 30 finance topics with definitions, formulas and examples",
    "• 60 topic-wise finance MCQs with explanations",
    "• Your portfolio performance and holdings",
    "• Portfolio risk and recommendations",
    "• Finance MCQs and practice questions",
    "",
    "Ask me a question in your own words. I'll explain it step by step with examples."
  ].join("\n");
}

// ================= STOCK REASONING COMPATIBILITY =================

// Used by the Intelligence service to turn agent evidence into a short explanation.
// Returns null when no LLM is configured so the caller falls back to its deterministic text -
// it must never route evidence prompts into the canned-answer engine.
async function askStockReasoning(prompt) {
  const llm = require("./llm/gemini");
  if (!llm.isConfigured()) return null;
  return llm.generateText(prompt, { temperature: 0.2, maxOutputTokens: 300 });
}

// ================= EXPORTS =================

module.exports = {
  askFinPilot,
  askStockReasoning
};