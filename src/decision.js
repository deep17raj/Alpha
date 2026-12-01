// Pure, rule-based decision engine. No network, no LLM: every output is traceable to the inputs.

export const VERDICT_SUPPORT = {
  "true": 1,
  "mostly true": 0.8,
  "mixed": 0.4,
  "unverified": 0.2,
  "misleading": 0.15,
  "mostly false": 0.1,
  "false": 0,
};

const UNSUPPORTED = new Set(["misleading", "mostly false", "false"]);
const SUPPORTED = new Set(["true", "mostly true"]);

export const DEFAULT_PRICED_IN_THRESHOLD = 0.03;

const MAX_CONFIDENCE = 0.95;
const clamp = (n, lo = 0, hi = MAX_CONFIDENCE) => Math.min(hi, Math.max(lo, n));
const round2 = (n) => Math.round(n * 100) / 100;

export function normaliseVerdict(v) {
  if (typeof v !== "string") return null;
  const k = v.trim().toLowerCase();
  return k in VERDICT_SUPPORT ? k : null;
}

export function normaliseOutcome(v) {
  if (typeof v !== "string") return null;
  const k = v.trim().toLowerCase();
  return ["yes", "no", "unresolved"].includes(k) ? k : null;
}

export function pricedInCheck({ priceUsd, refPrice, direction, threshold }) {
  if (!Number.isFinite(refPrice) || refPrice <= 0) {
    return { checked: false, triggered: false, reason: "no reference price supplied" };
  }
  if (!Number.isFinite(priceUsd) || priceUsd <= 0) {
    return { checked: false, triggered: false, reason: "live price unavailable" };
  }
  const move = (priceUsd - refPrice) / refPrice;
  let triggered;
  if (direction === "up") triggered = move >= threshold;
  else if (direction === "down") triggered = move <= -threshold;
  else triggered = Math.abs(move) >= threshold;
  return { checked: true, triggered, movePct: round2(move * 100), thresholdPct: round2(threshold * 100), refPrice, priceUsd };
}

/**
 * legs.factCheck = { ok, verdict }   (FACT_CHECK_GENERAL)
 * legs.event     = { ok, outcome }   (EVENT_OUTCOME_RESOLUTION_GENERAL: yes | no | unresolved)
 * legs.price     = { ok, priceUsd }  (STOCK_PRICE_US_EQUITY)
 */
// Reports whether the two judgment sources point the same way. It is informational only and
// never feeds back into the decision, so existing records keep reproducing.
export function sourceAgreement(verdict, outcome) {
  const claim = !verdict ? "none" : SUPPORTED.has(verdict) ? "supports" : UNSUPPORTED.has(verdict) ? "disputes" : "neutral";
  const event = outcome === "yes" ? "supports" : outcome === "no" ? "disputes" : outcome === "unresolved" ? "neutral" : "none";
  const takesSide = (s) => s === "supports" || s === "disputes";
  let status;
  if (takesSide(claim) && takesSide(event)) status = claim === event ? "agree" : "conflict";
  else if (takesSide(claim) || takesSide(event)) status = "partial";
  else status = "insufficient";
  return { status, factCheck: claim, event };
}

export function decide({ legs, refPrice, direction, threshold = DEFAULT_PRICED_IN_THRESHOLD }) {
  const reasons = [];
  const verdict = legs.factCheck?.ok ? normaliseVerdict(legs.factCheck.verdict) : null;
  const outcome = legs.event?.ok ? normaliseOutcome(legs.event.outcome) : null;
  const pricedIn = pricedInCheck({
    priceUsd: legs.price?.ok ? Number(legs.price.priceUsd) : NaN,
    refPrice,
    direction,
    threshold,
  });
  const support = verdict ? VERDICT_SUPPORT[verdict] : 0;
  const base = { support, verdict, outcome, pricedIn, agreement: sourceAgreement(verdict, outcome) };

  const why = (leg) => (leg?.error ? ` (${leg.error})` : "");
  if (!legs.factCheck?.ok) reasons.push(`Fact-check unavailable${why(legs.factCheck)}, so the claim is unverified.`);
  else if (!verdict) reasons.push(`Fact-check returned an unrecognised verdict (${JSON.stringify(legs.factCheck.verdict)}); treated as unverified.`);
  else reasons.push(`Fact-check verdict: ${legs.factCheck.verdict} (support ${support.toFixed(2)}).`);

  if (!legs.event?.ok) reasons.push(`Event-resolution evidence unavailable${why(legs.event)}.`);
  else if (!outcome) reasons.push("Event resolution returned an unrecognised outcome.");
  else reasons.push(`Event resolution: ${outcome}${outcome === "yes" ? " (corroborated: reported as having happened)" : outcome === "no" ? " (contradicted: reported as not having happened)" : " (not yet resolved either way)"}.`);

  if (pricedIn.checked) {
    reasons.push(
      `Price moved ${pricedIn.movePct > 0 ? "+" : ""}${pricedIn.movePct}% vs reference ${pricedIn.refPrice} (threshold ${pricedIn.thresholdPct}%)${direction ? `, direction ${direction}` : ""}.`,
    );
  } else {
    reasons.push(`Priced-in check skipped: ${pricedIn.reason}.`);
  }

  if (verdict && UNSUPPORTED.has(verdict)) {
    reasons.push("Decision: IGNORE. The claim is not substantiated.");
    return { ...base, decision: "IGNORE", confidence: round2(clamp(0.6 + 0.4 * (1 - support))), reasons };
  }
  if (outcome === "no") {
    reasons.push("Decision: IGNORE. The underlying event is reported as not having happened.");
    return { ...base, decision: "IGNORE", confidence: 0.85, reasons };
  }
  if (pricedIn.triggered) {
    const excess = Math.abs(pricedIn.movePct) / 100 - threshold;
    reasons.push("Decision: IGNORE. The asset has already repriced; the information is no longer an edge.");
    return { ...base, decision: "IGNORE", confidence: round2(clamp(0.7 + excess * 5, 0.7, 0.95)), reasons };
  }
  if (!verdict || !SUPPORTED.has(verdict)) {
    reasons.push("Decision: WAIT. Evidence is insufficient to commit capital.");
    return { ...base, decision: "WAIT", confidence: verdict === "mixed" ? 0.6 : 0.5, reasons };
  }

  const eventScore = outcome === "yes" ? 1 : outcome === "unresolved" ? 0.5 : 0.3;
  const pricedScore = pricedIn.checked ? 1 : 0.4;
  const confidence = round2(clamp(0.55 * support + 0.25 * eventScore + 0.2 * pricedScore));
  reasons.push("Decision: ACT. Claim is substantiated and no evidence shows it is already priced in.");
  if (!pricedIn.checked) reasons.push("Confidence is reduced because priced-in status could not be checked.");
  return { ...base, decision: "ACT", confidence, reasons };
}
