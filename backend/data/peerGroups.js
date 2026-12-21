// Curated peer groups of liquid NSE stocks. Comparing a stock with real peers (e.g. PNB vs other
// public-sector banks) is far more meaningful than the first 20 alphabetical companies in a broad
// sector such as "Finance". Symbols that no longer trade are simply dropped when no price is found.
const GROUPS = [
  { name: "Public sector banks", sector: "Financial Services", symbols: ["SBIN", "BANKBARODA", "CANBK", "UNIONBANK", "PNB", "INDIANB", "BANKINDIA", "IOB", "UCOBANK", "CENTRALBK", "MAHABANK"] },
  { name: "Private banks", sector: "Financial Services", symbols: ["HDFCBANK", "ICICIBANK", "AXISBANK", "KOTAKBANK", "INDUSINDBK", "FEDERALBNK", "IDFCFIRSTB", "BANDHANBNK", "RBLBANK", "AUBANK", "YESBANK"] },
  { name: "IT services", sector: "Technology", symbols: ["TCS", "INFY", "WIPRO", "HCLTECH", "TECHM", "LTIM", "PERSISTENT", "COFORGE", "MPHASIS", "OFSS"] },
  { name: "Oil & gas", sector: "Energy", symbols: ["RELIANCE", "ONGC", "IOC", "BPCL", "HINDPETRO", "GAIL", "OIL", "PETRONET"] },
  { name: "Automobiles", sector: "Consumer Cyclical", symbols: ["MARUTI", "TATAMOTORS", "M&M", "BAJAJ-AUTO", "EICHERMOT", "HEROMOTOCO", "TVSMOTOR", "ASHOKLEY"] },
  { name: "Pharmaceuticals", sector: "Healthcare", symbols: ["SUNPHARMA", "DRREDDY", "CIPLA", "DIVISLAB", "LUPIN", "AUROPHARMA", "TORNTPHARM", "ZYDUSLIFE", "ALKEM"] },
  { name: "FMCG", sector: "Consumer Defensive", symbols: ["HINDUNILVR", "ITC", "NESTLEIND", "BRITANNIA", "DABUR", "GODREJCP", "MARICO", "TATACONSUM", "COLPAL"] },
  { name: "Metals & mining", sector: "Basic Materials", symbols: ["TATASTEEL", "JSWSTEEL", "HINDALCO", "VEDL", "SAIL", "JINDALSTEL", "NMDC", "NATIONALUM", "APLAPOLLO"] },
  { name: "Power", sector: "Utilities", symbols: ["NTPC", "POWERGRID", "TATAPOWER", "ADANIPOWER", "NHPC", "JSWENERGY", "TORNTPOWER"] },
  { name: "Basic & industrial chemicals", sector: "Basic Materials", symbols: ["TATACHEM", "GHCL", "GUJALKALI", "DCW", "DEEPAKNTR"] },
  { name: "Cement", sector: "Basic Materials", symbols: ["ULTRACEMCO", "AMBUJACEM", "SHREECEM", "ACC", "DALMIACEM", "JKCEMENT", "RAMCOCEM"] },
  { name: "NBFCs & finance", sector: "Financial Services", symbols: ["BAJFINANCE", "BAJAJFINSV", "CHOLAFIN", "SHRIRAMFIN", "MUTHOOTFIN", "MANAPPURAM", "PFC", "RECLTD", "LICHSGFIN"] },
  { name: "Insurance", sector: "Financial Services", symbols: ["SBILIFE", "HDFCLIFE", "ICICIPRULI", "LICI", "ICICIGI", "STARHEALTH"] },
  { name: "Telecom", sector: "Communication Services", symbols: ["BHARTIARTL", "IDEA", "INDUSTOWER", "TATACOMM"] },
  { name: "Capital goods & defence", sector: "Industrials", symbols: ["LT", "SIEMENS", "ABB", "BHEL", "CUMMINSIND", "HAL", "BEL"] },
  { name: "Real estate", sector: "Real Estate", symbols: ["DLF", "GODREJPROP", "OBEROIRLTY", "PRESTIGE", "LODHA"] },
];

const ALL_PRIORITY = new Set(GROUPS.flatMap((g) => g.symbols));

function findPeerGroup(symbol) {
  const s = String(symbol || "").toUpperCase();
  return GROUPS.find((g) => g.symbols.includes(s)) || null;
}

module.exports = { GROUPS, ALL_PRIORITY, findPeerGroup };
