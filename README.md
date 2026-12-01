# Alpha Intelligence

An autonomous pre-trade verification agent for the Telegraph Hackathon Season II, Apps & Agents track.

Given a market-moving claim and an affected ticker, the agent **buys three pieces of intelligence through Telegraph with x402 payments**, combines them with a transparent rule set, and emits an **ACT / WAIT / IGNORE** record with a confidence score and the full receipt chain behind it. It never executes trades. Every output is a provenance-and-confidence record about a claim, not a verdict on a live event and not investment advice.

> **Network:** Base Sepolia testnet only. All spend is test USDC. Nothing here is production, mainnet, or real customer demand.

## What it buys

| Leg | Telegraph intent | Question it answers |
|---|---|---|
| Claim | `FACT_CHECK_GENERAL` | Is the underlying claim substantiated? (`True` ... `False`, `Unverified`) |
| Event | `EVENT_OUTCOME_RESOLUTION_GENERAL` | Has the event publicly resolved? (`yes` / `no` / `unresolved`) |
| Price | `STOCK_PRICE_US_EQUITY` | What is the live price of the affected ticker? (deterministic class) |

All three are requested in parallel with `POST /engine/v1/ask` using `intent` + `params`, so **Telegraph routes each request to the highest-ranked miner; the app never picks or hardcodes a miner.** Each purchase is paid automatically through x402 (the client handles the `402` challenge, signs, and retries).

## The decision rules (no LLM, fully deterministic)

1. Claim verdict is `False`, `Mostly False`, or `Misleading` -> **IGNORE** (not substantiated).
2. Event outcome is `no` -> **IGNORE** (the event is reported as not having happened).
3. Price has already moved at least 3% versus your reference price (in the claimed direction, if given) -> **IGNORE** (already priced in).
4. Verdict is `Unverified` or `Mixed`, or the fact-check leg failed -> **WAIT** (insufficient evidence).
5. Otherwise (`True` / `Mostly True`, not contradicted, not repriced) -> **ACT**, with confidence from the verdict strength, whether the event has resolved, and whether the priced-in check ran.

The logic lives in [`src/decision.js`](src/decision.js) and is covered by unit tests. The priced-in check needs a reference price you supply (the price before the news); without it the check is skipped, confidence is reduced, and the record says so.

## Quick start

Requires Node.js 20 or newer.

```powershell
npm install
npm run setup      # generates a throwaway testnet wallet in .env (key never printed)
```

Fund the printed wallet address with **test USDC on Base Sepolia** at <https://faucet.circle.com> (choose Base Sepolia, USDC). No ETH is needed: x402 `exact` payments are signed off-chain and the facilitator pays gas.

```powershell
npm run balance                                   # confirm the USDC arrived
npm run quote -- --claim "Nvidia announced a major multi-year data center supply deal this morning" --ticker NVDA
                                                  # free: shows the price of each leg, pays nothing
npm run verify -- --claim "Nvidia announced a major multi-year data center supply deal this morning" --ticker NVDA --ref-price 120
npm run serve                                     # web UI at http://127.0.0.1:8787
```

A verification costs about **$0.03** (three asks at about $0.01 each) and takes roughly 10 to 45 seconds depending on the miners (the fact-check leg is usually the slowest).

## Try these

Most claims currently end in **WAIT**, because the top-ranked fact-check miner on testnet returns a verdict for only some claims (see Limitations). That is the app behaving correctly, not breaking. To reach **ACT**, use a claim that miner is known to answer, with a reference price close to the live price. These returned a verdict of `True` in testing:

```powershell
npm run verify -- --claim "Amazon acquired Whole Foods Market in 2017" --ticker AMZN --ref-price 254 --direction up
npm run verify -- --claim "Nvidia is headquartered in Santa Clara, California" --ticker NVDA --ref-price 150 --direction up
npm run verify -- --claim "Apple Inc. is headquartered in Cupertino, California" --ticker AAPL --ref-price 358 --direction up
```

Set `--ref-price` about 6% below the live price to see **IGNORE (already priced in)**. Miner answers vary between runs, so a repeat can differ: the Apple claim returned `True` in one run and no verdict in another, and the Amazon claim has been the most consistent.

## Web UI

`npm run serve`, then open <http://127.0.0.1:8787>.

- Live pipeline: the three purchases show as running, then complete one by one with miner, cost and latency (the server streams progress as NDJSON from `POST /api/verify?stream=1`).
- Decision card with a confidence ring, the reasons, and a priced-in meter showing the move against the threshold.
- Evidence cards with copyable signal and receipt hashes, signal-verified status, and a settlement link to the Base Sepolia explorer.
- Copy summary, download the audit JSON, and a permalink: the URL hash (`#<record-id>`) reopens any saved record.
- A light dashboard layout with a timing chart of the three parallel purchases, one-click example claims, and a visible tag on any leg answered by the authors' miner.

## Spend controls and safety

- **Per-payment hard cap** (`MAX_AMOUNT_PER_PAYMENT`, default $0.05): enforced by the x402 client's `spendControls.allowedAssets`. The client refuses to sign anything larger.
- **Process spend cap** (`SPEND_CAP_USDC`, default $0.50): the app refuses to start new purchases once committed spend would exceed it. Reservations are released when a request fails before settlement.
- **Test wallet only.** The key lives in a gitignored `.env`. Do not reuse a key that holds real funds.
- **The web UI binds to 127.0.0.1 and runs one verification at a time**, because it spends from your wallet. Do not expose it publicly.
- Input is validated before any payment; a bad request is rejected with nothing charged.
- Each result's `signal_hash` is re-checked against `GET /engine/v1/signal/{hash}`, and the record states whether it verified.

## Failure cases a reviewer can trigger

| Try this | Expected result |
|---|---|
| Claim shorter than 8 characters, or ticker `not a ticker!` | Rejected before any payment: "Input rejected before any payment was made" |
| A claim the ranked fact-check miner cannot answer (common on testnet, see Limitations) | The leg is marked failed ("miner returned no usable verdict"), the other legs still count, and the decision is **WAIT** unless another leg decides it. See `records/` for a live example |
| Obscure or non-existent ticker that passes the format check (e.g. `ZZZZZ`) | Depends on what the ranked miners return. The app does not crash: each leg reports its own status, and a failed or unusable price leg skips the priced-in check and is listed in the record |
| Unfunded wallet | Payment fails; every leg reports the error; decision is **WAIT** |
| `MAX_AMOUNT_PER_PAYMENT=5000` in `.env` | The client refuses to sign a $0.01 payment ("allowedAssets" refusal) and nothing is spent |
| `SPEND_CAP_USDC=100000` in `.env` | Each ask reserves up to the per-payment cap ($0.05), so the third parallel purchase is refused ("Spend cap reached") and the decision degrades to **WAIT** |
| `X402_NETWORK` set to a network the node does not offer | Clear error pointing to `npm run quote`, which lists the networks the node currently offers |
| Node outage (HTTP 502/503/504) | Reported as a platform outage, not a request error |

## Audit records

Every run writes `records/<id>.json` containing the input, the decision and reasons, and per-leg evidence: intent, miner, result, `signal_hash` and whether it verified, cost, latency, and the Telegraph receipt (`receipt_hash`, payer, amount, chain, settlement `tx_hash`). The `records/` folder holds the audit records from live runs.

## Live evidence

Real runs on Base Sepolia, each buying three intents for about $0.03 with settlement receipts and verified `signal_hash`es. Reference prices were taken from a public quote at run time, standing in for the "price before the news" a desk would supply. The claims are settled facts, chosen so the verdicts are reproducible.

| Record | Claim / ticker | Decision | Why |
|---|---|---|---|
| `2026-11-29T19-58-49…` | Amazon acquired Whole Foods Market in 2017 | **ACT** (0.95) | Verdict `True`, event resolved, price flat vs reference |
| `2026-11-29T19-58-57…` | same claim, reference 6% below live | **IGNORE** (0.85) | Substantiated, but price already moved +6% |
| `2026-11-29T19-53-38…` | Tesla permanently ceased all vehicle production | **IGNORE** (0.85) | Event resolution reports it did not happen (the fact-check miner returned no verdict) |
| `2026-11-29T19-51-38…` | Microsoft completed its Activision Blizzard acquisition | **WAIT** (0.5) | Fact-check miner returned no verdict; no reference price supplied |

The reference price stands for the desk's mark at the moment it saw the claim. The ACT record therefore demonstrates the mechanics (a substantiated claim with no repricing), not the real-world freshness of a 2017 acquisition.

Price legs were cross-checked against an independent public quote for AAPL (358.54) and MSFT (492.85) and matched exactly. When two legs settle in the same facilitator batch they share one `tx_hash`; they are still distinguished by their own `receipt_hash`.

## Tests

```powershell
npm test
```

Covers the decision engine, input validation, the three-intent purchase flow against a faked Telegraph, spend-cap accounting, receipt decoding, retry behaviour, and outage handling. These tests use a fake network; they do **not** prove live behaviour. Live evidence is in `records/`.

## Mission

**Mission 05, Conflict Intelligence** (systematic macro and commodities funds): the mission is about market-moving claims that are fabricated or unsourced, and asks for outputs traceable to the inputs bought. This app takes a claim, buys the verification and market evidence, and returns a decision whose every input carries a receipt and a cost.

## Commercial summary

1. **Who and how often:** macro and quantitative trading desks that act on breaking claims; every market-moving headline, many times a day.
2. **What it improves:** today an analyst checks sources by hand with no record of what was known when. This produces a decision in seconds with a reconstructible, costed evidence trail.
3. **What it does today:** three paid Telegraph purchases per decision on Base Sepolia testnet, about $0.03 and 10 to 45 seconds, with receipts and `signal_hash` verification. Audit records from live runs are in `records/`.
4. **Why adopt or pay, and what remains:** compliance and best-execution teams need a record of what was known at decision time. Remaining before production: mainnet settlement, wider asset coverage, and a validated priced-in model beyond a simple reference-price threshold.
5. **How to try and who maintains it:** Quick start above. Maintained by `[TEAM / CONTACT]`.

## Limitations (stated plainly)

- **Testnet only.** Telegraph's current network is testnet; this is not production or mainnet usage, and no third-party customer activity is claimed.
- `EVENT_OUTCOME_RESOLUTION_GENERAL` returns a resolved outcome (`yes` / `no` / `unresolved`), not a probability.
- "Priced in" is a simple threshold on a reference price you provide. It is not a model of market efficiency.
- `FACT_CHECK_GENERAL` and `EVENT_OUTCOME_RESOLUTION_GENERAL` are judgment-class intents, and evidence quality depends on the miners ranked for them at the time. **In a probe of nine settled claims on 29 Nov 2026, the top-ranked fact-check miner returned a verdict for 3 and none of the false claims**; the rest came back with no verdict. The app treats that as missing evidence (WAIT), never as a guess, but expect many claims to end in WAIT until supply improves. Always read the per-leg evidence.
- Verification latency is dominated by the miners and varied from about 9 to 43 seconds in testing.
- US equities only (`STOCK_PRICE_US_EQUITY`).
- Not investment advice. No trades are executed.

## Disclosure

**Related miner.** The authors of this app operate the miner **TelegraphIntent** (miner id `83159274`) on the Telegraph testnet. It serves two of the three intents this app buys: `FACT_CHECK_GENERAL` and `EVENT_OUTCOME_RESOLUTION_GENERAL`. It does not serve `STOCK_PRICE_US_EQUITY`.

**How the app avoids favouring it.**
- Every purchase is an auto-routed `POST /engine/v1/ask` with `intent` and `params`. The app never pins a miner and never calls `/engine/v1/ask/{minerId}`, so Telegraph's ranking alone decides who answers.
- Any leg answered by a miner listed in `OWN_MINER_IDS` (set to `83159274`) is marked `ownMiner: true` in its audit record and counted in `disclosure.legsAnsweredByAuthorsMiner`. The CLI and web UI show a visible tag on that leg.
- The payer wallet is a freshly generated throwaway testnet wallet funded from Circle's public faucet. It is not the miner's wallet.

**What actually happened.** In the four committed records, all 12 purchases were answered by other miners (`TxLens`, id 9002, and `CNBC Quote AAPL`, id 40008). None was answered by TelegraphIntent. Those records were generated before the `ownMiner` flag was added, so they do not carry it; the miner ids in each record are the evidence.

If a future request is routed to the authors' miner, that is a legitimate result of the ranking, but it is flagged so reviewers can discount or exclude it.

## Submission checklist

- [ ] Star <https://github.com/telegraphprotocol/bounties> and give your GitHub username in the submission (required).
- [ ] Fill in `[TEAM / CONTACT]` above. The Disclosure section is written; confirm it is accurate for your team and repeat it in the submission form.
- [ ] Commit real `records/` from live runs as evidence.
- [ ] Record a 2 to 5 minute demo: problem, Telegraph request, miner and receipt evidence, observed cost, decision, how to try it.
