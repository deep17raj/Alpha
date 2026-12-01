import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { replayDecision } from "../src/replay.js";

const record = () => ({
  input: { claim: "Amazon acquired Whole Foods Market in 2017", ticker: "AMZN", refPrice: 254.12, direction: "up" },
  decision: { action: "ACT", confidence: 0.95, reasons: [] },
  evidence: [
    { leg: "factCheck", ok: true, result: { verdict: "True" } },
    { leg: "event", ok: true, result: { outcome: "yes" } },
    { leg: "price", ok: true, result: { price_usd: 254.12 } },
  ],
});

test("a faithful record replays to the same decision", () => {
  const r = replayDecision(record());
  assert.equal(r.action, "ACT");
  assert.equal(r.matches, true);
});

test("tampering with stored evidence is detected", () => {
  const forged = record();
  forged.evidence[0].result.verdict = "False";
  const r = replayDecision(forged);
  assert.equal(r.matches, false);
  assert.equal(r.action, "IGNORE");
  assert.equal(r.stored.action, "ACT");
});

test("tampering with the stored decision is detected", () => {
  const forged = record();
  forged.decision.confidence = 0.99;
  assert.equal(replayDecision(forged).matches, false);
});

test("a failed leg replays as missing evidence, not a crash", () => {
  const r = record();
  r.evidence[0] = { leg: "factCheck", ok: false, error: "miner returned no usable verdict (missing)", result: { verdict: null } };
  r.decision = { action: "WAIT", confidence: 0.5, reasons: [] };
  const out = replayDecision(r);
  assert.equal(out.action, "WAIT");
  assert.equal(out.matches, true);
});

test("every committed audit record reproduces its stored decision", () => {
  const dir = join(import.meta.dirname, "..", "records");
  const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  assert.ok(files.length > 0);
  for (const f of files) {
    const r = replayDecision(JSON.parse(readFileSync(join(dir, f), "utf8")));
    assert.equal(r.matches, true, `${f}: stored ${r.stored.action}/${r.stored.confidence}, replayed ${r.action}/${r.confidence}`);
  }
});
