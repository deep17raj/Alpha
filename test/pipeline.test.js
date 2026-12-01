import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient, decodeHeaderJson } from "../src/telegraph.js";
import { verifyClaim, validateInput, tickerMismatch, InputError } from "../src/verify.js";

const cfg = {
  baseUrl: "https://example.invalid",
  network: "eip155:84532",
  asset: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
  maxAmountPerPayment: 50000,
  maxBudgetUsdc: 0,
  spendCapUsdc: 500000,
  networkLabel: "test",
  recordsDir: "",
};

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64");

function fakePaidFetch(answers, { failIntent, amount = "10000" } = {}) {
  const calls = [];
  const fn = async (_url, init) => {
    const { intent, params, max_budget_usdc } = JSON.parse(init.body);
    calls.push({ intent, params, max_budget_usdc });
    if (intent === failIntent) {
      return new Response(JSON.stringify({ error: "no_compatible_miner" }), { status: 503 });
    }
    const body = {
      miner_id: "1",
      miner_name: `miner-${intent}`,
      result: answers[intent],
      field_status: Object.fromEntries(Object.keys(answers[intent]).map((k) => [k, "ok"])),
      cost_usd: 0.01,
      duration_ms: 120,
      intent,
      signal_hash: `0x${intent.length.toString(16).padStart(8, "0")}`,
    };
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: {
        "x-telegraph-receipt": b64({ receipt_hash: "0xrcpt", rail: "x402", payer: "0xpayer", amount_uusdc: amount, chain: cfg.network, tx_hash: "0xtx", settlement: "onchain", timestamp: 1 }),
        "payment-response": "settled",
      },
    });
  };
  fn.calls = calls;
  return fn;
}

const happy = {
  FACT_CHECK_GENERAL: { verdict: "True", claim: "x" },
  EVENT_OUTCOME_RESOLUTION_GENERAL: { outcome: "unresolved", event: "x" },
  STOCK_PRICE_US_EQUITY: { price_usd: 101 },
};

const tmp = () => mkdtempSync(join(tmpdir(), "alpha-"));
const input = { claim: "Nvidia announced a big supply deal", ticker: "nvda", refPrice: 100 };

test("buys exactly three intents with the right params and budget", async () => {
  const f = fakePaidFetch(happy);
  const dir = tmp();
  const client = createClient({ cfg, fetchWithPayment: f, plainFetch: async () => new Response("{}", { status: 200 }) });
  const rec = await verifyClaim(client, input, { cfg: { ...cfg, recordsDir: dir } });
  assert.equal(f.calls.length, 3);
  assert.deepEqual(f.calls.map((c) => c.intent).sort(), Object.keys(happy).sort());
  assert.ok(f.calls.every((c) => c.max_budget_usdc === undefined), "budget must be omitted on Base");
  assert.equal(f.calls.find((c) => c.intent === "STOCK_PRICE_US_EQUITY").params.ticker, "NVDA");
  assert.equal(rec.decision.action, "ACT");
  assert.equal(rec.tradesExecuted, false);
  assert.equal(rec.evidence.every((e) => e.receipt?.txHash === "0xtx"), true);
  assert.equal(readdirSync(dir).length, 1);
  rmSync(dir, { recursive: true });
});

test("progress events are emitted for start, each leg, and deciding", async () => {
  const f = fakePaidFetch(happy);
  const dir = tmp();
  const events = [];
  const client = createClient({ cfg, fetchWithPayment: f, plainFetch: async () => new Response("{}") });
  await verifyClaim(client, input, { cfg: { ...cfg, recordsDir: dir }, onProgress: (e) => events.push(e) });
  assert.equal(events[0].type, "start");
  assert.equal(events.filter((e) => e.type === "leg").length, 3);
  assert.ok(events.filter((e) => e.type === "leg").every((e) => e.ok === true && e.miner));
  assert.equal(events.at(-1).type, "deciding");
  rmSync(dir, { recursive: true });
});

test("legs answered by an authors' miner are flagged in the record", async () => {
  const f = fakePaidFetch(happy);
  const dir = tmp();
  const client = createClient({ cfg, fetchWithPayment: f, plainFetch: async () => new Response("{}") });
  const flagged = await verifyClaim(client, input, { cfg: { ...cfg, ownMinerIds: ["1"], recordsDir: dir } });
  assert.ok(flagged.evidence.every((e) => e.ownMiner === true));
  assert.equal(flagged.disclosure.legsAnsweredByAuthorsMiner, 3);
  const clean = await verifyClaim(client, input, { cfg: { ...cfg, ownMinerIds: ["83159274"], recordsDir: dir } });
  assert.ok(clean.evidence.every((e) => e.ownMiner === false));
  assert.equal(clean.disclosure.legsAnsweredByAuthorsMiner, 0);
  rmSync(dir, { recursive: true });
});

test("one failed leg degrades to WAIT and is reported, not thrown", async () => {
  const f = fakePaidFetch(happy, { failIntent: "FACT_CHECK_GENERAL" });
  const dir = tmp();
  const client = createClient({ cfg, fetchWithPayment: f, plainFetch: async () => new Response("{}") });
  const rec = await verifyClaim(client, input, { cfg: { ...cfg, recordsDir: dir } });
  assert.equal(rec.decision.action, "WAIT");
  const failed = rec.evidence.find((e) => e.intent === "FACT_CHECK_GENERAL");
  assert.equal(failed.ok, false);
  assert.match(failed.error, /no_compatible_miner/);
  rmSync(dir, { recursive: true });
});

test("budget is sent only when configured", async () => {
  const f = fakePaidFetch(happy);
  const client = createClient({ cfg: { ...cfg, maxBudgetUsdc: 20000 }, fetchWithPayment: f });
  await client.ask("STOCK_PRICE_US_EQUITY", { ticker: "NVDA" });
  assert.equal(f.calls[0].max_budget_usdc, 20000);
});

test("spend cap blocks purchases once exhausted", async () => {
  const f = fakePaidFetch(happy, { amount: "20000" });
  const client = createClient({ cfg: { ...cfg, maxAmountPerPayment: 20000, spendCapUsdc: 50000 }, fetchWithPayment: f });
  await client.ask("FACT_CHECK_GENERAL", { claim: "a long enough claim" });
  await client.ask("STOCK_PRICE_US_EQUITY", { ticker: "NVDA" });
  assert.equal(client.committed(), 40000);
  await assert.rejects(() => client.ask("STOCK_PRICE_US_EQUITY", { ticker: "AAPL" }), /Spend cap reached/);
  assert.equal(f.calls.length, 2);
});

test("committed spend tracks actual receipts, not the worst-case reservation", async () => {
  const f = fakePaidFetch(happy, { amount: "10000" });
  const client = createClient({ cfg, fetchWithPayment: f });
  await client.ask("STOCK_PRICE_US_EQUITY", { ticker: "NVDA" });
  assert.equal(client.committed(), 10000);
});

test("a pre-payment failure releases the spend reservation", async () => {
  const f = async () => new Response(JSON.stringify({ error: "no_compatible_miner" }), { status: 503 });
  const client = createClient({ cfg, fetchWithPayment: f });
  await assert.rejects(() => client.ask("FACT_CHECK_GENERAL", { claim: "a long enough claim" }));
  assert.equal(client.committed(), 0);
});

test("a bare 402 after signing is explained and releases the reservation", async () => {
  const f = async () => new Response(JSON.stringify({ error: "payment required" }), { status: 402 });
  const client = createClient({ cfg, fetchWithPayment: f });
  await assert.rejects(() => client.ask("FACT_CHECK_GENERAL", { claim: "a long enough claim" }), /insufficient test USDC/);
  assert.equal(client.committed(), 0);
});

test("'no exact option on this network' gives a helpful message and is not retried", async () => {
  let calls = 0;
  const f = async () => {
    calls++;
    throw new Error("Failed to create payment payload: No network/scheme registered for x402 version: 2");
  };
  const dir = tmp();
  const client = createClient({ cfg, fetchWithPayment: f, plainFetch: async () => new Response("{}") });
  const rec = await verifyClaim(client, input, { cfg: { ...cfg, recordsDir: dir } });
  assert.equal(calls, 3, "one attempt per leg, no sequential retries");
  assert.match(rec.evidence[0].error, /npm run quote/);
  assert.equal(client.committed(), 0);
  rmSync(dir, { recursive: true });
});

test("a payment failure on one leg is retried sequentially", async () => {
  let first = true;
  const base = fakePaidFetch(happy);
  const f = async (url, init) => {
    if (JSON.parse(init.body).intent === "STOCK_PRICE_US_EQUITY" && first) {
      first = false;
      throw new Error("authorization nonce already used");
    }
    return base(url, init);
  };
  const dir = tmp();
  const client = createClient({ cfg, fetchWithPayment: f, plainFetch: async () => new Response("{}") });
  const rec = await verifyClaim(client, input, { cfg: { ...cfg, recordsDir: dir } });
  const price = rec.evidence.find((e) => e.intent === "STOCK_PRICE_US_EQUITY");
  assert.equal(price.ok, true);
  assert.equal(price.retriedSequentially, true);
  rmSync(dir, { recursive: true });
});

test("a 200 whose fields are all non-ok is treated as a failed leg", async () => {
  const f = async () =>
    new Response(JSON.stringify({ result: { verdict: "True" }, field_status: { verdict: "unavailable" }, signal_hash: "0x1" }), { status: 200 });
  const client = createClient({ cfg, fetchWithPayment: f });
  const bought = await client.ask("FACT_CHECK_GENERAL", { claim: "a long enough claim" });
  assert.equal(bought.degraded, true);
});

test("a 200 with an ok echo but a null verdict is a failed leg that says so", async () => {
  const answers = { ...happy, FACT_CHECK_GENERAL: { claim: "x", verdict: null } };
  const f = async (_u, init) => {
    const { intent } = JSON.parse(init.body);
    const result = answers[intent];
    const field_status = Object.fromEntries(Object.entries(result).map(([k, v]) => [k, v === null ? "missing" : "ok"]));
    return new Response(JSON.stringify({ result, field_status, signal_hash: "0x1", cost_usd: 0.01, miner_name: "m" }), { status: 200 });
  };
  const dir = tmp();
  const client = createClient({ cfg, fetchWithPayment: f, plainFetch: async () => new Response("{}") });
  const rec = await verifyClaim(client, input, { cfg: { ...cfg, recordsDir: dir } });
  const fc = rec.evidence.find((e) => e.intent === "FACT_CHECK_GENERAL");
  assert.equal(fc.ok, false);
  assert.match(fc.error, /no usable verdict \(missing\)/);
  assert.equal(rec.decision.action, "WAIT");
  assert.ok(rec.decision.reasons[0].includes("no usable verdict"));
  rmSync(dir, { recursive: true });
});

test("outage (502) produces a clear platform-outage message", async () => {
  const f = async () => new Response("error code: 502", { status: 502 });
  const client = createClient({ cfg, fetchWithPayment: f });
  await assert.rejects(() => client.ask("FACT_CHECK_GENERAL", { claim: "a long enough claim" }), /node unavailable/);
});

test("input validation rejects bad input before any payment", () => {
  assert.throws(() => validateInput({ claim: "short", ticker: "NVDA" }), InputError);
  assert.throws(() => validateInput({ claim: "a long enough claim", ticker: "not a ticker!" }), InputError);
  assert.throws(() => validateInput({ claim: "a long enough claim", ticker: "NVDA", refPrice: -3 }), InputError);
  assert.throws(() => validateInput({ claim: "a long enough claim", ticker: "NVDA", direction: "sideways" }), InputError);
  assert.equal(validateInput({ claim: "a long enough claim", ticker: "brk.b" }).ticker, "BRK.B");
});

test("ticker mismatch is detected only when the miner echoes a different ticker", () => {
  assert.equal(tickerMismatch("NVDA", { ticker: "MSFT" }), "MSFT");
  assert.equal(tickerMismatch("NVDA", { symbol: "nvda" }), null);
  assert.equal(tickerMismatch("NVDA", { ticker: "NVDA" }), null);
  assert.equal(tickerMismatch("NVDA", null), null);
  assert.equal(tickerMismatch("NVDA", { claim: "something else" }), null);
});

test("receipt header decoding tolerates garbage", () => {
  assert.equal(decodeHeaderJson("%%%not-base64-json%%%"), null);
  assert.equal(decodeHeaderJson(null), null);
  assert.deepEqual(decodeHeaderJson(b64({ a: 1 })), { a: 1 });
});

test("createClient without a key and not read-only refuses clearly", () => {
  assert.throws(() => createClient({ cfg: { ...cfg, privateKey: "" } }), /EVM_PRIVATE_KEY/);
});
