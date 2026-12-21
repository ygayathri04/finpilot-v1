// A company announcement can only help explain TODAY's move if it is recent.
// Older announcements are still shown, but as background - never as evidence for today's move.
const RECENT_DAYS = 7;

function eventAgeDays(event, now = Date.now()) {
  if (!event) return null;
  const raw = event.publishedAt || event.date || event.timestamp || "";
  const t = raw ? Date.parse(raw) : NaN;
  if (!Number.isFinite(t) || t > now) return null;
  return (now - t) / 86400000;
}

function isRecentEvent(event, now = Date.now()) {
  const age = eventAgeDays(event, now);
  return age !== null && age <= RECENT_DAYS;
}

module.exports = { RECENT_DAYS, eventAgeDays, isRecentEvent };
