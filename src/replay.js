import { decide } from "./decision.js";

const get = (result, key) => (result && typeof result === "object" ? result[key] : undefined);

// Re-derive a saved decision from the evidence stored in its audit record. Pure and free:
// no purchases are made. Signal hashes are re-checked separately against the node.
export function replayDecision(record) {
  const by = Object.fromEntries((record.evidence || []).map((e) => [e.leg, e]));
  const fc = by.factCheck, ev = by.event, pr = by.price;
  const decision = decide({
    legs: {
      factCheck: { ok: Boolean(fc?.ok), error: fc?.error, verdict: get(fc?.result, "verdict") },
      event: { ok: Boolean(ev?.ok), error: ev?.error, outcome: get(ev?.result, "outcome") },
      price: { ok: Boolean(pr?.ok), error: pr?.error, priceUsd: get(pr?.result, "price_usd") },
    },
    refPrice: record.input?.refPrice,
    direction: record.input?.direction,
  });
  const stored = record.decision || {};
  return {
    action: decision.decision,
    confidence: decision.confidence,
    reasons: decision.reasons,
    matches: decision.decision === stored.action && decision.confidence === stored.confidence,
    reasonsIdentical: JSON.stringify(decision.reasons) === JSON.stringify(stored.reasons),
    stored: { action: stored.action, confidence: stored.confidence },
  };
}
