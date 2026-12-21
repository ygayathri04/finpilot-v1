// backend/agents/reasoningAgent.js
const { isRecentEvent, eventAgeDays, RECENT_DAYS } = require("../lib/eventFreshness");

function toNumber(value) {
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function getConfidence({
  stockChange,
  marketAnalysis,
  companyAnalysis,
  topEvent,
}) {
  let strongEvidence = 0;
  let supportingEvidence = 0;

  // Stock price movement is one evidence source.
  if (stockChange !== null) {
    supportingEvidence += 1;
  }

  // Market comparison is useful only when analysis is available.
  if (marketAnalysis?.available === true) {
    supportingEvidence += 1;
  }

  // Sector comparison requires a valid average and peer count.
  const sectorAverage = toNumber(
    companyAnalysis?.sectorAverageChangePercent
  );

  const peerCount = toNumber(companyAnalysis?.peerCount);

  if (
    companyAnalysis?.available === true &&
    sectorAverage !== null &&
    peerCount !== null &&
    peerCount > 0
  ) {
    supportingEvidence += 1;
  }

  // A recent, relevant event can strengthen the assessment.
  const eventImpact = String(topEvent?.impact || "").toUpperCase();
  const eventConfidence = String(
    topEvent?.confidence || ""
  ).toUpperCase();

  const relevanceScore = toNumber(topEvent?.relevanceScore);

  // Only a RECENT announcement can support an explanation of today's move.
  if (
    topEvent &&
    isRecentEvent(topEvent) &&
    ["HIGH", "MEDIUM"].includes(eventImpact) &&
    relevanceScore !== null &&
    relevanceScore >= 50
  ) {
    supportingEvidence += 1;

    if (
      eventImpact === "HIGH" &&
      eventConfidence === "HIGH" &&
      relevanceScore >= 70
    ) {
      strongEvidence += 1;
    }
  }

  // Confidence is based on evidence quality, not just its count.
  if (
    strongEvidence >= 1 &&
    supportingEvidence >= 3
  ) {
    return "HIGH";
  }

  if (supportingEvidence >= 2) {
    return "MEDIUM";
  }

  return "LOW";
}

function buildWhatHappened(stockChange, priceMovement) {
  if (stockChange === null) {
    return "Reliable stock price movement data is unavailable.";
  }

  const direction =
    stockChange > 0
      ? "increased"
      : stockChange < 0
        ? "decreased"
        : "remained unchanged";

  const percentage = Math.abs(stockChange).toFixed(2);

  const movementDate = priceMovement?.date
    ? ` for the available trading session (${priceMovement.date})`
    : "";

  return `The stock ${direction} by ${percentage}%${movementDate}.`;
}

function buildMarketSignal(marketAnalysis) {
  if (!marketAnalysis?.available) {
    return "Market comparison data is unavailable.";
  }

  const classification =
    marketAnalysis.classification ||
    marketAnalysis.signal ||
    "UNKNOWN";

  const description =
    marketAnalysis.explanation ||
    marketAnalysis.summary ||
    marketAnalysis.message;

  return description
    ? description
    : "Market relationship could not be classified.";
}

function buildCompanySignal(companyAnalysis) {
  if (!companyAnalysis?.available) {
    return "Company or sector comparison data is unavailable.";
  }

  const classification =
    companyAnalysis.classification ||
    companyAnalysis.signal ||
    "UNKNOWN";

  const description =
    companyAnalysis.explanation ||
    companyAnalysis.summary ||
    companyAnalysis.message;

  return description
    ? description
    : "Peer relationship could not be classified.";
}

function buildNewsSignal(topEvent) {
  if (!topEvent) {
    return "No significant company event was identified in the available news.";
  }

  const title =
    topEvent.displayTitle || topEvent.title ||
    topEvent.headline ||
    "Company event";

  const impact = String(
    topEvent.impact || "UNKNOWN"
  ).toUpperCase();

  const date = topEvent.date
    ? ` Date: ${topEvent.date}.`
    : "";

  if (eventAgeDays(topEvent)===null) return `The date of the selected announcement (${title}) is not verified for this session; it is background only.`;
  if (!isRecentEvent(topEvent)) {
    return `The latest significant announcement (${title}${topEvent.date ? `, ${topEvent.date}` : ""}) is more than ${RECENT_DAYS} days old, so it is background context, not an explanation for today's move.`;
  }

  return `${title}. Classified impact: ${impact}.${date}`;
}

function buildOverallAssessment({
  stockChange,
  marketAnalysis,
  companyAnalysis,
  topEvent,
}) {
  const parts = [];
  if (stockChange !== null) parts.push(`The stock moved ${stockChange.toFixed(2)}% in the available session.`);
  else parts.push("Stock price movement is unavailable; only background evidence can be assessed.");
  const market = toNumber(marketAnalysis?.marketChangePercent ?? marketAnalysis?.changePercent ?? marketAnalysis?.data?.changePercent);
  const peers = toNumber(companyAnalysis?.sectorAverageChangePercent);
  if (marketAnalysis?.available && market !== null && stockChange !== null) parts.push(`The benchmark moved ${market.toFixed(2)}%, a difference of ${(stockChange-market).toFixed(2)} percentage points.`);
  if (companyAnalysis?.available && peers !== null && stockChange !== null) parts.push(`Peers averaged ${peers.toFixed(2)}%; the stock differed by ${(stockChange-peers).toFixed(2)} percentage points. ${companyAnalysis?.companySignal === "SECTOR_ALIGNED" || (!companyAnalysis?.companySignal && companyAnalysis?.classification !== "COMPANY_SPECIFIC" && Math.abs(stockChange-peers)<=0.5) ? "Shared sector factors may be relevant." : "Stock-specific factors may also be relevant."}`);
  if (topEvent && isRecentEvent(topEvent)) parts.push("A recent company announcement provides context.");
  else if (topEvent) parts.push(eventAgeDays(topEvent)===null?"The selected announcement has an unverified date; it is background only.":`The selected significant announcement is older than ${RECENT_DAYS} days; it is background only.`);
  else parts.push("No significant company filing was identified in the available evidence.");
  return parts.join(" ") + " These observations do not establish the cause of the movement.";
}

function analyzeReasoning(input = {}) {
  const {
    symbol = "UNKNOWN",
    priceMovement = {},
    marketAnalysis = {},
    companyAnalysis = {},
    topEvent = null,
  } = input;

  const stockChange = toNumber(
    priceMovement?.changePercent ??
    priceMovement?.percentageChange
  );

  const confidence = getConfidence({
    stockChange,
    marketAnalysis,
    companyAnalysis,
    topEvent,
  });

  const whatHappened = buildWhatHappened(
    stockChange,
    priceMovement
  );

  const marketSignal = buildMarketSignal(marketAnalysis);

  const companySignal = buildCompanySignal(companyAnalysis);

  const newsSignal = buildNewsSignal(topEvent);

  const overallAssessment = buildOverallAssessment({
    stockChange,
    marketAnalysis,
    companyAnalysis,
    topEvent,
  });

  return {
    symbol,

    whatHappened,

    marketSignal,

    companySignal,

    newsSignal,

    overallAssessment,

    confidence,

    evidence: {
      stockMovementAvailable: stockChange !== null,
      marketComparisonAvailable:
        marketAnalysis?.available === true,
      companyComparisonAvailable:
        companyAnalysis?.available === true,
      relevantEventAvailable: Boolean(topEvent && isRecentEvent(topEvent)),
      olderEventOnly: Boolean(topEvent && !isRecentEvent(topEvent)),
      topEventAgeDays: eventAgeDays(topEvent),
    },

    disclaimer:
      "This assessment is based on available market, company and news data. It is not a prediction or a buy/sell recommendation.",
  };
}

module.exports = {
  analyzeReasoning,
};