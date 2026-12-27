// When to show Apple's rating prompt: only after 7+ days since first use and 5+ distinct days of use,
// and at most once per app version. Apple also caps it at 3 a year.
export const REVIEW_KEY = "aircraftTimeReviewV1";
const DAY_MS = 86400000;

const dayKey = now => new Date(now).toDateString();

export function recordUse(state, now) {
  const s = state && typeof state === "object" ? state : {};
  const days = Array.isArray(s.days) ? s.days.slice(-5) : [];
  const today = dayKey(now);
  if (!days.includes(today)) days.push(today);
  return { first: Number.isFinite(s.first) ? s.first : now, days: days.slice(-5), asked: s.asked || null };
}

export function shouldAsk(state, now, version) {
  return !!state && now - state.first >= 7 * DAY_MS && state.days.length >= 5 && state.asked !== version;
}
