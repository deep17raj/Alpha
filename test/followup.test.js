import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { usMarketState, buildFollowUp, followUpRecords, listFollowUps, validRecordId } from "../src/followup.js";

const rec = (id, ticker, price, extra = {}) => ({
  id, createdAt: "2026-11-29T19:58:00.000Z",
  input: { claim: "a long enough claim", ticker, direction: extra.direction },
  decision: { action: extra.action || "ACT", confidence: 0.9, reasons: [] },
  evidence: [{ leg: "price", ok: price !== null, result: price === null ? null : { price_usd: price }, receipt: { timestamp: 1795981813 } }],
});

const fakeClient = (priceByTicker) => {
  const calls = [];
  return {
    calls,
    ask: async (intent, params) => {
      calls.push({ intent, params });
      return { result: { price_usd: priceByTicker[params.ticker] }, echoedInput: params, degraded: false, minerId: "40008", minerName: "m", signalHash: "0xabc", costUsd: 0.01, receipt: { receipt_hash: "0xr", tx_hash: "0xt", amount_uusdc: "10000", chain: "eip155:84532", timestamp: 1796100000 } };
    },
  };
};
const tmp = () => mkdtempSync(join(tmpdir(), "fu-"));
const NOW = new Date("2026-12-01T12:50:00.000Z");

test("US market state is tagged from New York time, including weekends", () => {
  assert.equal(usMarketState("2026-11-29T19:58:00Z").open, false);
  assert.match(usMarketState("2026-11-29T19:58:00Z").label, /weekend/);
  assert.equal(usMarketState("2026-12-01T15:00:00Z").open, true);
  assert.equal(usMarketState("2026-12-01T12:50:00Z").open, false);
  assert.equal(usMarketState("2026-12-01T21:30:00Z").open, false);
});

test("a follow-up measures the price change and the direction hit without any accuracy claim", () => {
  const up = buildFollowUp(rec("r1xxxxxxxx", "AMZN", 100, { direction: "up" }), { priceUsd: 102, at: NOW.toISOString(), bought: { minerId: "1", minerName: "m", signalHash: "0x1", costUsd: 0.01, receipt: null } });
  assert.equal(up.movePct, 2);
  assert.equal(up.inClaimedDirection, true);
  const down = buildFollowUp(rec("r2xxxxxxxx", "AMZN", 100, { direction: "down" }), { priceUsd: 102, at: NOW.toISOString(), bought: { minerId: "1", minerName: "m", signalHash: "0x1", costUsd: 0.01, receipt: null } });
  assert.equal(down.inClaimedDirection, false);
  const none = buildFollowUp(rec("r3xxxxxxxx", "AMZN", 100), { priceUsd: 98, at: NOW.toISOString(), bought: { minerId: "1", minerName: "m", signalHash: "0x1", costUsd: 0.01, receipt: null } });
  assert.equal(none.inClaimedDirection, null);
  assert.ok(none.hoursElapsed > 30);
  const flat = buildFollowUp(rec("r4xxxxxxxx", "AMZN", 100, { direction: "up" }), { priceUsd: 100, at: NOW.toISOString(), bought: { minerId: "1", minerName: "m", signalHash: "0x1", costUsd: 0.01, receipt: null } });
  assert.equal(flat.movePct, 0);
  assert.equal(flat.inClaimedDirection, null, "no change is neither a hit nor a miss");
});

test("the price is bought once per ticker and each record gets its own entry", async () => {
  const dir = tmp(), c = fakeClient({ AMZN: 260, NVDA: 150 });
  const { entries, skipped, purchases } = await followUpRecords(c, [rec("a1xxxxxxxx", "AMZN", 254), rec("a2xxxxxxxx", "AMZN", 255), rec("a3xxxxxxxx", "NVDA", 152)], { dir, nowFn: () => NOW });
  assert.equal(c.calls.length, 2, "one purchase per ticker");
  assert.equal(entries.length, 3);
  assert.equal(skipped.length, 0);
  assert.equal(purchases.filter((p) => p.ok).length, 2);
  assert.equal(listFollowUps("a1xxxxxxxx", dir).length, 1);
  assert.equal(readdirSync(dir).length, 3);
  rmSync(dir, { recursive: true });
});

test("records without a usable decision-time price, or too young, are skipped without buying", async () => {
  const dir = tmp(), c = fakeClient({ AMZN: 260 });
  const young = { ...rec("y1xxxxxxxx", "AMZN", 254), createdAt: "2026-12-01T12:49:00.000Z" };
  young.evidence[0].receipt.timestamp = Math.floor(new Date("2026-12-01T12:49:00Z") / 1000);
  const out = await followUpRecords(c, [rec("n1xxxxxxxx", "AMZN", null), young], { dir, minHours: 1, nowFn: () => NOW });
  assert.equal(c.calls.length, 0);
  assert.equal(out.entries.length, 0);
  assert.equal(out.skipped.length, 2);
  rmSync(dir, { recursive: true });
});

test("a failed price purchase is reported and saves nothing", async () => {
  const dir = tmp();
  const c = { ask: async () => { throw new Error("Telegraph node unavailable (HTTP 502)"); } };
  const out = await followUpRecords(c, [rec("f1xxxxxxxx", "AMZN", 254)], { dir, nowFn: () => NOW });
  assert.equal(out.entries.length, 0);
  assert.match(out.skipped[0].reason, /unavailable/);
  assert.equal(readdirSync(dir).length, 0);
  rmSync(dir, { recursive: true });
});

test("a miner that echoes a different ticker is rejected", async () => {
  const dir = tmp();
  const c = { ask: async () => ({ result: { price_usd: 10 }, echoedInput: { ticker: "MSFT" }, degraded: false }) };
  const out = await followUpRecords(c, [rec("m1xxxxxxxx", "AMZN", 254)], { dir, nowFn: () => NOW });
  assert.equal(out.entries.length, 0);
  assert.match(out.skipped[0].reason, /not AMZN/);
  rmSync(dir, { recursive: true });
});

test("record ids are validated so paths cannot escape the folders", () => {
  assert.equal(validRecordId("2026-12-01T05-33-18-251Z-fac9a6"), true);
  for (const bad of ["../secret", "..", "a/b", "a\\b", "", "short", "x".repeat(200), "ok..bad.json"]) assert.equal(validRecordId(bad), false, bad);
  assert.deepEqual(listFollowUps("../../etc/passwd"), []);
});
