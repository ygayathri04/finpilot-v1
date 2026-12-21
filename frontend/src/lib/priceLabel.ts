// Human-readable freshness label for a quote returned by /api/market/:symbol.
export type QuoteFreshness = {
  dataType?: string;
  asOf?: string | null;
  dataDate?: string;
  source?: string;
};

export function freshnessLabel(q: QuoteFreshness): string {
  const src = q.source ? ` · ${q.source}` : "";
  if (q.dataType === "LIVE_DELAYED") {
    const t = q.asOf ? ` · ${new Date(q.asOf).toLocaleTimeString()}` : "";
    return `Live (≈15 min delay)${t}${src}`;
  }
  if (q.dataType === "LAST_CLOSE") return `Market closed · last close ${q.dataDate ?? ""}${src}`;
  if (q.dataType === "END_OF_DAY") return `End of day ${q.dataDate ?? ""}${src}`;
  return q.source ? `Source: ${q.source}` : "";
}
