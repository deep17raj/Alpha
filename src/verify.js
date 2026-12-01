import { mkdirSync, writeFileSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { config, INTENTS } from "./config.js";
import { decide } from "./decision.js";

export class InputError extends Error {
  constructor(message) {
    super(message);
    this.name = "InputError";
  }
}

const TICKER_RE = /^[A-Z]{1,5}([.-][A-Z]{1,2})?$/;

export function validateInput(raw) {
  const claim = String(raw?.claim ?? "").trim();
  if (claim.length < 8) throw new InputError("claim must be at least 8 characters.");
  if (claim.length > 500) throw new InputError("claim must be at most 500 characters.");

  const ticker = String(raw?.ticker ?? "").trim().toUpperCase();
  if (!TICKER_RE.test(ticker)) throw new InputError("ticker must look like AAPL or BRK.B.");

  const event = String(raw?.event ?? "").trim() || claim;
  if (event.length > 500) throw new InputError("event must be at most 500 characters.");

  let refPrice;
  if (raw?.refPrice !== undefined && raw.refPrice !== null && raw.refPrice !== "") {
    refPrice = Number(raw.refPrice);
    if (!Number.isFinite(refPrice) || refPrice <= 0) throw new InputError("refPrice must be a positive number.");
  }

  const direction = raw?.direction ? String(raw.direction).toLowerCase() : undefined;
  if (direction && !["up", "down"].includes(direction)) throw new InputError("direction must be 'up' or 'down'.");

  return { claim, ticker, event, refPrice, direction };
}

function pick(result, key) {
  if (result && typeof result === "object") {
    if (key in result) return result[key];
    for (const v of Object.values(result)) {
      if (v && typeof v === "object" && key in v) return v[key];
    }
  }
  return undefined;
}

const LEGS = [
  { name: "factCheck", intent: INTENTS.factCheck, params: (i) => ({ claim: i.claim }) },
  { name: "event", intent: INTENTS.event, params: (i) => ({ event: i.event }) },
  { name: "price", intent: INTENTS.price, params: (i) => ({ ticker: i.ticker }) },
];

// A miner that echoes back a different ticker than we asked for answered the wrong question.
export function tickerMismatch(requested, echoed) {
  if (!echoed || typeof echoed !== "object") return null;
  for (const [k, v] of Object.entries(echoed)) {
    if (typeof v === "string" && /^(ticker|symbol)$/i.test(k) && v.trim().toUpperCase() !== requested) return v;
  }
  return null;
}

const PRIMARY = { factCheck: "verdict", event: "outcome", price: "price_usd" };

async function buyLeg(client, leg, input) {
  try {
    const bought = await client.ask(leg.intent, leg.params(input));
    const wrong = leg.name === "price" ? tickerMismatch(input.ticker, bought.echoedInput) : null;
    if (wrong) {
      return { name: leg.name, ok: false, bought, error: `miner answered for ticker ${wrong}, not ${input.ticker}` };
    }
    const key = PRIMARY[leg.name];
    const value = pick(bought.result, key);
    const status = bought.fieldStatus?.[key];
    if (bought.degraded || value === null || value === undefined || (status && status !== "ok")) {
      return { name: leg.name, ok: false, bought, error: `miner returned no usable ${key}${status ? ` (${status})` : ""}` };
    }
    return { name: leg.name, ok: true, bought, error: null };
  } catch (err) {
    return { name: leg.name, ok: false, bought: null, error: err.message, paymentFailed: Boolean(err.paymentFailed) };
  }
}

async function runLegs(client, input, sequential, onProgress) {
  const run = async (leg, retried = false) => {
    const r = await buyLeg(client, leg, input);
    onProgress?.({
      type: "leg",
      leg: leg.name,
      intent: leg.intent,
      ok: r.ok,
      retried,
      error: r.error,
      miner: r.bought?.minerName ?? null,
      costUsd: r.bought?.costUsd ?? null,
      durationMs: r.bought?.durationMs ?? null,
    });
    return r;
  };
  if (sequential) {
    const out = [];
    for (const leg of LEGS) out.push(await run(leg));
    return out;
  }
  const first = await Promise.all(LEGS.map((leg) => run(leg)));
  const results = [];
  for (let i = 0; i < first.length; i++) {
    if (first[i].paymentFailed) {
      const retry = await run(LEGS[i], true);
      results.push({ ...retry, retried: true });
    } else {
      results.push(first[i]);
    }
  }
  return results;
}

function toEvidence(leg, def, verification, cfg) {
  const b = leg.bought;
  return {
    leg: def.name,
    intent: def.intent,
    ok: leg.ok,
    ownMiner: Boolean(b && b.minerId !== null && cfg.ownMinerIds?.includes(String(b.minerId))),
    error: leg.error,
    retriedSequentially: Boolean(leg.retried),
    result: b?.result ?? null,
    echoedInput: b?.echoedInput ?? null,
    fieldStatus: b?.fieldStatus ?? null,
    miner: b ? { id: b.minerId, name: b.minerName } : null,
    signalHash: b?.signalHash ?? null,
    signalVerified: verification ? verification.verified : null,
    costUsd: b?.costUsd ?? null,
    durationMs: b?.durationMs ?? null,
    receipt: b?.receipt
      ? {
          receiptHash: b.receipt.receipt_hash,
          rail: b.receipt.rail,
          payer: b.receipt.payer,
          amountUusdc: b.receipt.amount_uusdc,
          chain: b.receipt.chain,
          txHash: b.receipt.tx_hash,
          settlement: b.receipt.settlement,
          timestamp: b.receipt.timestamp,
        }
      : null,
  };
}

export async function verifyClaim(client, rawInput, { sequential = false, checkSignals = true, save = true, cfg = config, onProgress } = {}) {
  const input = validateInput(rawInput);
  const started = Date.now();
  onProgress?.({ type: "start", legs: LEGS.map((l) => ({ leg: l.name, intent: l.intent })) });
  const legs = await runLegs(client, input, sequential, onProgress);
  onProgress?.({ type: "deciding" });
  const byName = Object.fromEntries(legs.map((l) => [l.name, l]));

  const decision = decide({
    legs: {
      factCheck: { ok: byName.factCheck.ok, error: byName.factCheck.error, verdict: pick(byName.factCheck.bought?.result, "verdict") },
      event: { ok: byName.event.ok, error: byName.event.error, outcome: pick(byName.event.bought?.result, "outcome") },
      price: { ok: byName.price.ok, error: byName.price.error, priceUsd: pick(byName.price.bought?.result, "price_usd") },
    },
    refPrice: input.refPrice,
    direction: input.direction,
  });

  const verifications = {};
  if (checkSignals) {
    await Promise.all(
      legs.map(async (l) => {
        if (l.bought?.signalHash) verifications[l.name] = await client.verifySignal(l.bought.signalHash);
      }),
    );
  }

  const evidence = LEGS.map((def) => toEvidence(byName[def.name], def, verifications[def.name], cfg));
  const totalUsd = evidence.reduce((s, e) => s + (e.costUsd ?? 0), 0);
  const totalUusdc = evidence.reduce((s, e) => s + Number(e.receipt?.amountUusdc ?? 0), 0);

  const record = {
    version: 1,
    id: `${new Date().toISOString().replace(/[:.]/g, "-")}-${randomBytes(3).toString("hex")}`,
    createdAt: new Date().toISOString(),
    network: cfg.network,
    networkLabel: cfg.networkLabel,
    input,
    decision: { action: decision.decision, confidence: decision.confidence, reasons: decision.reasons },
    signals: { verdict: decision.verdict, outcome: decision.outcome, support: decision.support, pricedIn: decision.pricedIn, agreement: decision.agreement },
    evidence,
    cost: { totalUsd: Math.round(totalUsd * 1e6) / 1e6, totalUusdc, maxAmountPerPayment: cfg.maxAmountPerPayment },
    disclosure: { legsAnsweredByAuthorsMiner: evidence.filter((e) => e.ownMiner).length, routing: "automatic (no miner pinning)" },
    latencyMs: Date.now() - started,
    tradesExecuted: false,
  };

  if (save) {
    mkdirSync(cfg.recordsDir, { recursive: true });
    writeFileSync(join(cfg.recordsDir, `${record.id}.json`), JSON.stringify(record, null, 2));
  }
  return record;
}

export function listRecords(limit = 20, cfg = config) {
  try {
    return readdirSync(cfg.recordsDir)
      .filter((f) => f.endsWith(".json"))
      .sort()
      .reverse()
      .slice(0, limit)
      .map((f) => JSON.parse(readFileSync(join(cfg.recordsDir, f), "utf8")));
  } catch {
    return [];
  }
}
