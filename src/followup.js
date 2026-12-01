import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { config, INTENTS } from "./config.js";
import { tickerMismatch } from "./verify.js";

const ID_RE = /^[A-Za-z0-9._-]{8,80}$/;
const round2 = (n) => Math.round(n * 100) / 100;

export function validRecordId(id) {
  return typeof id === "string" && ID_RE.test(id) && !id.includes("..");
}

// The price intent returns no as-of time, so we tag each purchase with whether US regular
// hours (09:30-16:00 New York time) were open when it was bought. Holidays are not modelled.
export function usMarketState(when) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "numeric", hour12: false,
  }).formatToParts(new Date(when));
  const get = (t) => parts.find((p) => p.type === t)?.value;
  const weekday = get("weekday");
  const hour = Number(get("hour")) % 24;
  const mins = hour * 60 + Number(get("minute"));
  const isWeekend = weekday === "Sat" || weekday === "Sun";
  const open = !isWeekend && mins >= 570 && mins < 960;
  return {
    open,
    label: open ? "US market open" : isWeekend ? "weekend, price is Friday's close" : "US market closed, price is the last close",
  };
}

export function decisionPrice(record) {
  const leg = (record.evidence || []).find((e) => e.leg === "price");
  const price = Number(leg?.result?.price_usd);
  if (!leg?.ok || !Number.isFinite(price) || price <= 0) return null;
  const ts = Number(leg.receipt?.timestamp);
  const at = Number.isFinite(ts) && ts > 0 ? new Date(ts * 1000).toISOString() : record.createdAt;
  return { priceUsd: price, at };
}

export async function buyPrice(client, ticker) {
  const bought = await client.ask(INTENTS.price, { ticker });
  const priceUsd = Number(bought.result?.price_usd);
  if (bought.degraded || !Number.isFinite(priceUsd) || priceUsd <= 0) throw new Error(`miner returned no usable price for ${ticker}`);
  const wrong = tickerMismatch(ticker, bought.echoedInput);
  if (wrong) throw new Error(`miner answered for ticker ${wrong}, not ${ticker}`);
  return { priceUsd, bought };
}

export function buildFollowUp(record, now) {
  const before = decisionPrice(record);
  if (!before) return null;
  const at = new Date(now.at);
  const hours = (at - new Date(before.at)) / 3.6e6;
  const move = ((now.priceUsd - before.priceUsd) / before.priceUsd) * 100;
  const direction = record.input?.direction ?? null;
  const b = now.bought;
  return {
    recordId: record.id,
    ticker: record.input.ticker,
    decision: record.decision.action,
    direction,
    decisionAt: before.at,
    decisionPriceUsd: before.priceUsd,
    decisionMarket: usMarketState(before.at),
    measuredAt: at.toISOString(),
    measuredPriceUsd: now.priceUsd,
    measuredMarket: usMarketState(at),
    hoursElapsed: round2(hours),
    movePct: round2(move),
    inClaimedDirection: direction && round2(move) !== 0 ? (direction === "up" ? move > 0 : move < 0) : null,
    miner: { id: b.minerId, name: b.minerName },
    signalHash: b.signalHash,
    costUsd: b.costUsd,
    receipt: b.receipt
      ? { receiptHash: b.receipt.receipt_hash, txHash: b.receipt.tx_hash, amountUusdc: b.receipt.amount_uusdc, chain: b.receipt.chain, timestamp: b.receipt.timestamp }
      : null,
  };
}

const fileFor = (id, dir) => join(dir, `${id}.json`);

export function listFollowUps(id, dir = config.followupsDir) {
  if (!validRecordId(id)) return [];
  try { return JSON.parse(readFileSync(fileFor(id, dir), "utf8")); } catch { return []; }
}

export function saveFollowUp(entry, dir = config.followupsDir) {
  mkdirSync(dir, { recursive: true });
  const all = listFollowUps(entry.recordId, dir);
  all.push(entry);
  writeFileSync(fileFor(entry.recordId, dir), JSON.stringify(all, null, 2));
}

export function loadRecord(id, recordsDir = config.recordsDir) {
  if (!validRecordId(id)) return null;
  const f = fileFor(id, recordsDir);
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null;
}

// Buys the price once per ticker (an auto-routed, receipted purchase) and writes one follow-up
// per eligible record. Never edits the evidence records themselves.
export async function followUpRecords(client, records, { minHours = 0, dir = config.followupsDir, nowFn = () => new Date() } = {}) {
  const skipped = [], byTicker = new Map();
  for (const r of records) {
    const before = decisionPrice(r);
    if (!before) { skipped.push({ id: r.id, reason: "no usable decision-time price in this record" }); continue; }
    if ((nowFn() - new Date(before.at)) / 3.6e6 < minHours) { skipped.push({ id: r.id, reason: `younger than ${minHours} h` }); continue; }
    if (!byTicker.has(r.input.ticker)) byTicker.set(r.input.ticker, []);
    byTicker.get(r.input.ticker).push(r);
  }
  const purchases = [], entries = [];
  await Promise.all([...byTicker].map(async ([ticker, recs]) => {
    try {
      const { priceUsd, bought } = await buyPrice(client, ticker);
      const now = { priceUsd, bought, at: nowFn().toISOString() };
      purchases.push({ ticker, ok: true, priceUsd, costUsd: bought.costUsd, miner: bought.minerName });
      for (const r of recs) { const e = buildFollowUp(r, now); if (e) { saveFollowUp(e, dir); entries.push(e); } }
    } catch (err) {
      purchases.push({ ticker, ok: false, error: err.message });
      for (const r of recs) skipped.push({ id: r.id, reason: `price purchase failed: ${err.message}` });
    }
  }));
  return { entries, skipped, purchases };
}
