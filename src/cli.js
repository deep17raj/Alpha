import { parseArgs } from "node:util";
import { config, INTENTS } from "./config.js";
import { createClient } from "./telegraph.js";
import { verifyClaim, InputError, validateInput, listRecords } from "./verify.js";
import { replayDecision } from "./replay.js";
import { followUpRecords, loadRecord } from "./followup.js";
import { readFileSync } from "node:fs";

const USAGE = `Alpha Intelligence: autonomous pre-trade claim verification (Telegraph testnet)

  node src/cli.js verify --claim "<text>" --ticker NVDA [--event "<text>"] [--ref-price 120.5]
                         [--direction up|down] [--sequential] [--no-signal-check] [--json]
  node src/cli.js quote  --claim "<text>" --ticker NVDA     (free: shows the price of each leg, pays nothing)
  node src/cli.js replay records/<file>.json                (free: re-derives the decision from the stored evidence
                                                             and re-checks every signal hash against the node)
  node src/cli.js followup [--min-hours 1] [--record <id>]  (buys the current price once per ticker, about $0.01 each, and
                                                             records the measured price change since each decision)
`;

async function followup(args) {
  const { values } = parseArgs({ args, options: { "min-hours": { type: "string" }, record: { type: "string" } } });
  const minHours = Number(values["min-hours"] ?? 0);
  let records = listRecords(1000);
  if (values.record) {
    const one = loadRecord(values.record);
    if (!one) throw new Error(`No record with id ${values.record}`);
    records = [one];
  }
  const client = createClient();
  const { entries, skipped, purchases } = await followUpRecords(client, records, { minHours });
  console.log("\nPrice purchases (auto-routed, receipted):");
  for (const p of purchases) console.log(`  ${p.ok ? "[ok ]" : "[FAIL]"} ${p.ticker}  ${p.ok ? `$${p.priceUsd} via ${p.miner} ($${p.costUsd})` : p.error}`);
  console.log("\nMeasured price change since each decision (not evidence of edge):");
  for (const e of entries.sort((a, b) => a.decisionAt.localeCompare(b.decisionAt))) {
    const dir = e.inClaimedDirection === null ? (e.direction && e.movePct === 0 ? "  no change" : "") : e.inClaimedDirection ? `  moved with the claimed direction (${e.direction})` : `  moved against the claimed direction (${e.direction})`;
    console.log(`  ${e.ticker.padEnd(5)} ${e.decision.padEnd(6)} $${e.decisionPriceUsd} -> $${e.measuredPriceUsd}  ${e.movePct > 0 ? "+" : ""}${e.movePct}%  after ${e.hoursElapsed} h${dir}`);
    console.log(`        decision price: ${e.decisionMarket.label}; measured price: ${e.measuredMarket.label}`);
  }
  if (skipped.length) { console.log("\nSkipped:"); for (const s of skipped) console.log(`  ${s.id.slice(0, 23)}: ${s.reason}`); }
  console.log(`\n${entries.length} follow-up(s) saved to followups/. Holidays are not accounted for.\n`);
}

async function replay(file) {
  const record = JSON.parse(readFileSync(file, "utf8"));
  const r = replayDecision(record);
  const client = createClient({ readOnly: true });
  console.log(`\nReplaying ${record.id}`);
  console.log(`claim: ${record.input.claim}  |  ticker: ${record.input.ticker}${record.input.refPrice ? `  |  reference ${record.input.refPrice}` : ""}\n`);
  console.log(`Stored decision:     ${r.stored.action} (${r.stored.confidence})`);
  console.log(`Re-derived decision: ${r.action} (${r.confidence})  ${r.matches ? "MATCH" : "MISMATCH"}${r.matches && !r.reasonsIdentical ? "  (reason wording differs: record predates a wording change)" : ""}`);
  let verified = 0, total = 0;
  console.log("\nSignal hashes re-checked against the node:");
  for (const e of record.evidence) {
    if (!e.signalHash) { console.log(`  [skip] ${e.intent}: no signal (leg failed before an answer)`); continue; }
    total++;
    const v = await client.verifySignal(e.signalHash);
    if (v.verified) verified++;
    console.log(`  [${v.verified ? "ok  " : "FAIL"}] ${e.intent} via ${e.miner?.name ?? "?"}  ${e.signalHash.slice(0, 18)}…`);
  }
  console.log(`\n${verified}/${total} signals verified. No purchases were made.\n`);
  if (!r.matches || verified !== total) process.exitCode = 1;
}

const color = { ACT: "\x1b[32m", WAIT: "\x1b[33m", IGNORE: "\x1b[31m", dim: "\x1b[2m", off: "\x1b[0m" };

function printRecord(r) {
  const c = color[r.decision.action] || "";
  console.log(`\n${c}${r.decision.action}${color.off}  confidence ${r.decision.confidence}   [${r.networkLabel}]`);
  console.log(`${color.dim}claim: ${r.input.claim}\nticker: ${r.input.ticker}${color.off}\n`);
  for (const reason of r.decision.reasons) console.log(`  - ${reason}`);
  console.log("\nEvidence purchased through Telegraph:");
  for (const e of r.evidence) {
    const status = e.ok ? "ok " : "FAIL";
    const miner = e.miner?.name ? ` via ${e.miner.name}${e.ownMiner ? " [operated by this app's authors]" : ""}` : "";
    const cost = e.costUsd !== null ? ` $${e.costUsd}` : "";
    console.log(`  [${status}] ${e.intent}${miner}${cost}`);
    if (e.error) console.log(`         ${e.error}`);
    if (e.signalHash) console.log(`         signal ${e.signalHash}${e.signalVerified === null ? "" : e.signalVerified ? " (verified)" : " (NOT verified)"}`);
    if (e.receipt?.txHash) console.log(`         tx ${e.receipt.txHash}`);
  }
  console.log(`\nTotal intelligence cost: $${r.cost.totalUsd}  |  latency ${r.latencyMs}ms  |  trades executed: ${r.tradesExecuted}`);
  console.log(`Audit record saved: records/${r.id}.json\n`);
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  if (!cmd || !["verify", "quote", "replay", "followup"].includes(cmd)) {
    console.log(USAGE);
    process.exitCode = cmd ? 1 : 0;
    return;
  }
  if (cmd === "followup") return followup(rest);
  if (cmd === "replay") {
    if (!rest[0]) throw new Error("Usage: node src/cli.js replay records/<file>.json");
    return replay(rest[0]);
  }
  const { values } = parseArgs({
    args: rest,
    options: {
      claim: { type: "string" },
      ticker: { type: "string" },
      event: { type: "string" },
      "ref-price": { type: "string" },
      direction: { type: "string" },
      sequential: { type: "boolean", default: false },
      "no-signal-check": { type: "boolean", default: false },
      json: { type: "boolean", default: false },
    },
  });
  const input = {
    claim: values.claim,
    ticker: values.ticker,
    event: values.event,
    refPrice: values["ref-price"],
    direction: values.direction,
  };

  if (cmd === "quote") {
    const v = validateInput(input);
    const client = createClient({ readOnly: true });
    const legs = [
      [INTENTS.factCheck, { claim: v.claim }],
      [INTENTS.event, { event: v.event }],
      [INTENTS.price, { ticker: v.ticker }],
    ];
    let total = 0;
    let offered = [];
    for (const [intent, params] of legs) {
      const q = await client.quote(intent, params);
      total += q.amount ?? 0;
      offered = q.accepts;
      console.log(`${intent.padEnd(36)} ${q.amount === null ? "no quote" : `$${(q.amount / 1e6).toFixed(4)}`}`);
    }
    console.log(`${"Total to buy".padEnd(36)} $${(total / 1e6).toFixed(4)}  (nothing was paid)`);
    console.log("\nPayment options the node currently offers:");
    for (const a of offered) console.log(`  ${a.scheme.padEnd(7)} ${a.network}`);
    if (!offered.some((a) => a.network === config.network && a.scheme === "exact")) {
      console.log(`\nWARNING: no x402 "exact" option on configured network ${config.network}. Set X402_NETWORK to one listed above.`);
    }
    return;
  }

  const client = createClient();
  const record = await verifyClaim(client, input, {
    sequential: values.sequential,
    checkSignals: !values["no-signal-check"],
  });
  if (values.json) console.log(JSON.stringify(record, null, 2));
  else printRecord(record);
}

main().catch((err) => {
  if (err instanceof InputError) {
    console.error(`Input rejected before any payment was made: ${err.message}`);
    process.exitCode = 2;
    return;
  }
  console.error(err.message);
  process.exitCode = 1;
});
