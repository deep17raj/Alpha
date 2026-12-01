import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, pricedInCheck, normaliseVerdict, sourceAgreement } from "../src/decision.js";

const ok = (extra) => ({ ok: true, ...extra });
const legs = ({ verdict = "True", outcome = "unresolved", priceUsd = 100 } = {}) => ({
  factCheck: ok({ verdict }),
  event: ok({ outcome }),
  price: ok({ priceUsd }),
});

test("substantiated, unresolved, not repriced -> ACT with high confidence", () => {
  const d = decide({ legs: legs({ verdict: "True", outcome: "unresolved", priceUsd: 101 }), refPrice: 100 });
  assert.equal(d.decision, "ACT");
  assert.ok(d.confidence >= 0.8, `confidence ${d.confidence}`);
});

test("source agreement is classified from the two judgment legs", () => {
  const a = (v, o) => sourceAgreement(v, o).status;
  assert.equal(a("true", "yes"), "agree");
  assert.equal(a("false", "no"), "agree");
  assert.equal(a("true", "no"), "conflict");
  assert.equal(a("false", "yes"), "conflict");
  assert.equal(a("unverified", "yes"), "partial");
  assert.equal(a("true", "unresolved"), "partial");
  assert.equal(a(null, "no"), "partial");
  assert.equal(a("unverified", "unresolved"), "insufficient");
  assert.equal(a(null, null), "insufficient");
});

test("source agreement is informational: it never changes the decision", () => {
  // Same evidence as the existing ACT / IGNORE tests: action and confidence must be unchanged.
  const act = decide({ legs: legs({ verdict: "True", outcome: "yes", priceUsd: 101 }), refPrice: 100 });
  assert.equal(act.decision, "ACT");
  assert.equal(act.agreement.status, "agree");
  const conflict = decide({ legs: legs({ verdict: "True", outcome: "no" }) });
  assert.equal(conflict.agreement.status, "conflict");
  assert.equal(conflict.decision, "IGNORE");
  assert.equal(conflict.confidence, 0.85);
});

test("confidence never claims certainty", () => {
  assert.ok(decide({ legs: legs({ verdict: "True", outcome: "yes" }), refPrice: 100 }).confidence <= 0.95);
  assert.ok(decide({ legs: legs({ verdict: "False" }) }).confidence <= 0.95);
});

test("ACT confidence is lower when priced-in cannot be checked", () => {
  const checked = decide({ legs: legs(), refPrice: 100 });
  const unchecked = decide({ legs: legs() });
  assert.equal(unchecked.decision, "ACT");
  assert.ok(unchecked.confidence < checked.confidence);
  assert.ok(unchecked.reasons.some((r) => r.includes("reduced")));
});

test("false claim -> IGNORE regardless of price", () => {
  for (const verdict of ["False", "Mostly False", "Misleading"]) {
    assert.equal(decide({ legs: legs({ verdict }), refPrice: 100 }).decision, "IGNORE", verdict);
  }
});

test("event contradicted -> IGNORE even if claim looks true", () => {
  assert.equal(decide({ legs: legs({ verdict: "True", outcome: "no" }) }).decision, "IGNORE");
});

test("already repriced past threshold -> IGNORE", () => {
  const d = decide({ legs: legs({ verdict: "True", priceUsd: 108 }), refPrice: 100 });
  assert.equal(d.decision, "IGNORE");
  assert.equal(d.pricedIn.triggered, true);
  assert.equal(d.pricedIn.movePct, 8);
});

test("direction filter: a move against the claim is not 'priced in'", () => {
  const against = decide({ legs: legs({ priceUsd: 92 }), refPrice: 100, direction: "up" });
  assert.equal(against.pricedIn.triggered, false);
  assert.equal(against.decision, "ACT");
  const withIt = decide({ legs: legs({ priceUsd: 108 }), refPrice: 100, direction: "up" });
  assert.equal(withIt.decision, "IGNORE");
});

test("unverified or mixed claim -> WAIT", () => {
  assert.equal(decide({ legs: legs({ verdict: "Unverified" }) }).decision, "WAIT");
  assert.equal(decide({ legs: legs({ verdict: "Mixed" }) }).decision, "WAIT");
});

test("fact-check leg failed -> WAIT, never ACT", () => {
  const d = decide({ legs: { factCheck: { ok: false }, event: ok({ outcome: "yes" }), price: ok({ priceUsd: 100 }) }, refPrice: 100 });
  assert.equal(d.decision, "WAIT");
});

test("all legs failed -> WAIT with explanatory reasons", () => {
  const d = decide({ legs: { factCheck: { ok: false }, event: { ok: false }, price: { ok: false } } });
  assert.equal(d.decision, "WAIT");
  assert.ok(d.reasons.length >= 3);
});

test("price leg failed with a ref price -> priced-in skipped, not crashed", () => {
  const d = decide({ legs: { factCheck: ok({ verdict: "True" }), event: ok({ outcome: "yes" }), price: { ok: false } }, refPrice: 100 });
  assert.equal(d.pricedIn.checked, false);
  assert.equal(d.decision, "ACT");
});

test("verdict normalisation is case-insensitive and rejects unknown values", () => {
  assert.equal(normaliseVerdict("MOSTLY TRUE"), "mostly true");
  assert.equal(normaliseVerdict("probably"), null);
  assert.equal(normaliseVerdict(undefined), null);
});

test("pricedInCheck rejects non-positive reference prices", () => {
  assert.equal(pricedInCheck({ priceUsd: 10, refPrice: 0, threshold: 0.03 }).checked, false);
  assert.equal(pricedInCheck({ priceUsd: 10, refPrice: -5, threshold: 0.03 }).checked, false);
});
