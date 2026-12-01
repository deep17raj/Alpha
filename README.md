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

**Source agreement (informational).** Each record also reports whether the fact-check and the event result point the same way: `agree`, `conflict`, `partial` (one source took a side) or `insufficient`. It is stored under `signals.agreement` and shown in the UI so disagreement between sources is visible, as Mission 05 asks. It never changes the decision: a conflict already resolves to IGNORE under rules 1 and 2, and a test confirms that action and confidence are unchanged.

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
npm run replay -- records/<file>.json             # free: reproduce any saved decision (see "Reproduce a decision for free")
npm run followup                                  # about $0.01 per ticker: measure the price change since each decision
```

A verification costs about **$0.03** (three asks at about $0.01 each) and takes roughly 10 to 45 seconds depending on the miners (the fact-check leg is usually the slowest).

## Try these

**What a live run returns depends on which fact-check miner Telegraph ranks first at that moment, and that has changed during the hackathon.** The app never picks a miner, so it cannot steer this.

- **29 Nov, `TxLens` ranked first:** `True` for the Amazon, Nvidia and Apple claims below, so they reached **ACT**.
- **1 Dec 05:33 UTC, the authors' own miner (`TelegraphIntent`) answered:** `Mostly True` for the Apple claim, **ACT** at 0.65, flagged as an own-miner leg.
- **30 Nov to 1 Dec, `FactWire` ranked first:** every answer we observed was `Unverified` (17 of 17: 6 are saved in `records/`, the other 11 came from probes), including all three claims below and five real business headlines published that morning. It answers in about 0.2 seconds, so it is not checking anything. The app treats `Unverified` as missing evidence and returns **WAIT**; it never guesses.

- **1 Dec 15:58 UTC, `LiveCert` ranked first for fact-check and event resolution:** `True` and `yes` for the Amazon claim, so a live run reached **ACT** at 95% (record `2026-12-01T15-58-43…`, reference 258, direction up; the price leg was answered by `VeriReceipt`). This is the run filmed in the demo video.

The ranking keeps changing, so a live run may return ACT or WAIT depending on the minute you try it. Both are the app behaving correctly. Every outcome is reproducible for free from the saved records (see "Reproduce a decision for free"). To try a live run:

```powershell
npm run verify -- --claim "Amazon acquired Whole Foods Market in 2017" --ticker AMZN --ref-price 254 --direction up
npm run verify -- --claim "Nvidia is headquartered in Santa Clara, California" --ticker NVDA --ref-price 150 --direction up
npm run verify -- --claim "Apple Inc. is headquartered in Cupertino, California" --ticker AAPL --ref-price 358 --direction up
```

Set `--ref-price` about 6% below the live price to see the **IGNORE (already priced in)** path, which does not depend on the fact-check verdict being `True`.

## Web UI

`npm run serve`, then open <http://127.0.0.1:8787>.

- Live pipeline: the three purchases show as running, then complete one by one with miner, cost and latency (the server streams progress as NDJSON from `POST /api/verify?stream=1`).
- Decision card with a confidence ring, the reasons, and a priced-in meter showing the move against the threshold.
- Evidence cards with copyable signal and receipt hashes, signal-verified status, and a settlement link to the Base Sepolia explorer.
- Copy summary, download the audit JSON, and a permalink: the URL hash (`#<record-id>`) reopens any saved record.
- A source-agreement row, a note on the priced-in meter saying whether US markets were open when the price was bought, and a **Price change since this decision** card with a "Measure now" button (about $0.01).
- A light dashboard layout with a timing chart of the three parallel purchases, one-click example claims, and a visible tag on any leg answered by the authors' miner.

## Spend controls and safety

- **Per-payment hard cap** (`MAX_AMOUNT_PER_PAYMENT`, default $0.05): enforced by the x402 client's `spendControls.allowedAssets`. The client refuses to sign anything larger.
- **Process spend cap** (`SPEND_CAP_USDC`, default $0.50): the app refuses to start new purchases once committed spend would exceed it. Reservations are released when a request fails before settlement.
- **Test wallet only.** The key lives in a gitignored `.env`. Do not reuse a key that holds real funds.
- **The web UI binds to 127.0.0.1 by default and runs one purchase at a time** (verifications and follow-ups share one lock and the spend cap), because it spends from your wallet. It binds publicly only when `HOST=0.0.0.0` is set or it detects Render. **There is no login on a public deployment**, so use a separate wallet holding only test USDC you are happy to spend (see "Deploy on Render").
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

Real runs on Base Sepolia, each buying three intents for about $0.03 with settlement receipts and verified `signal_hash`es. Reference prices were taken from a public quote at run time, standing in for the "price before the news" a desk would supply. The claims are settled facts, chosen so the verdicts are reproducible. `records/` holds every run, including the authors' own; the table lists the ones that each show something distinct.

| Record | Claim / ticker | Decision | Why |
|---|---|---|---|
| `2026-11-29T19-58-49…` | Amazon acquired Whole Foods Market in 2017 | **ACT** (0.95) | Verdict `True`, event resolved, price flat vs reference |
| `2026-11-29T19-58-57…` | same claim, reference 6% below live | **IGNORE** (0.85) | Substantiated, but price already moved +6% |
| `2026-11-29T19-53-38…` | Tesla permanently ceased all vehicle production | **IGNORE** (0.85) | Event resolution reports it did not happen (the fact-check miner returned no verdict) |
| `2026-11-29T19-51-38…` | Microsoft completed its Activision Blizzard acquisition | **WAIT** (0.5) | Fact-check miner returned no verdict; no reference price supplied |
| `2026-12-01T05-33-18…` | Apple Inc. is headquartered in Cupertino, California | **ACT** (0.65) | Verdict `Mostly True` from the authors' own miner (**flagged `ownMiner`**); confidence reduced because no reference price was given |
| `2026-12-01T08-46-09…`, `…08-46-19…`, `…08-46-29…` | Amazon, Nvidia and Apple settled facts | **WAIT** (0.5) | `FactWire` returned `Unverified`; the app declines to act on it |

The reference price stands for the desk's mark at the moment it saw the claim. The ACT record therefore demonstrates the mechanics (a substantiated claim with no repricing), not the real-world freshness of a 2017 acquisition.

Price legs were cross-checked against an independent public quote for AAPL (358.54) and MSFT (492.85) and matched exactly. When two legs settle in the same facilitator batch they share one `tx_hash`; they are still distinguished by their own `receipt_hash`.

## Reproduce a decision for free

Any saved record can be re-checked without buying anything:

```powershell
npm run replay -- records/2026-11-29T19-58-49-338Z-a5d1a7.json
```

It re-derives the decision from the evidence stored in the record using the same rules, compares it with the stored decision, and re-checks every `signal_hash` against `GET /engine/v1/signal/{hash}` on the node. Output ends with, for example, `3/3 signals verified. No purchases were made.`; the command exits non-zero if the decision does not reproduce or a signal fails to verify. A test confirms that every committed record reproduces, and that altering a stored verdict or decision is detected.

## Follow-up: measured price change since a decision

The original design for this project tracked how markets reacted after a signal. This is the honest, small version of that: a measurement, not a claim of accuracy.

```powershell
npm run followup                       # every saved record, one price purchase per ticker
npm run followup -- --min-hours 12     # only records at least 12 hours old
npm run followup -- --record <id>      # one record
```

For each record it buys the current price through Telegraph (an auto-routed, receipted `STOCK_PRICE_US_EQUITY` purchase, once per ticker), compares it with the price bought at decision time, and writes the result to `followups/<record-id>.json`. Evidence records are never edited. Each entry carries its own `signal_hash`, receipt and settlement tx, both timestamps, the elapsed hours, and the percentage change.

**Two things we do to keep this honest.** The price intent returns no as-of time, so each price is tagged with whether US regular hours (09:30 to 16:00 New York time) were open when it was bought. The 29 Nov decisions were made on a Sunday, so their prices are Friday's close; a follow-up taken before the US open is Monday's close. US holidays are not modelled. Second, a flat result (0%) is reported as "no change", never as a hit or a miss.

**What it shows today (1 Dec, 12:46 UTC, $0.05 for 5 price purchases):** for example the AMZN ACT record went from $254.12 (Friday's close) to $258.74 (Monday's close), +1.82% over 40.8 hours, moving with the stated direction. **This is not evidence that the decisions are accurate.** There are 12 observations, the claims are settled facts rather than news, most are flat because the market has not reopened, and no hit rate is reported because the sample cannot support one. It demonstrates the mechanism, and it works on any future record.

## Tests

```powershell
npm test
```

Covers the decision engine and source agreement, input validation, the three-intent purchase flow against a faked Telegraph, spend-cap accounting, receipt decoding, retry behaviour, outage handling, the replay (including tamper detection and a reproduction of every committed record), and the follow-up (market-hours tagging, once-per-ticker purchases, failure handling, and record-id validation). The purchase-flow tests use a fake network; they do **not** prove live behaviour. Live evidence is in `records/`.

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
- `FACT_CHECK_GENERAL` and `EVENT_OUTCOME_RESOLUTION_GENERAL` are judgment-class intents, and evidence quality depends on the miners ranked for them at the time. **On 29 Nov, the top-ranked fact-check miner returned a verdict for 3 of 9 settled claims and none of the false ones. From 30 Nov the top-ranked miner returned `Unverified` for every claim we tried, until the ranking changed again on 1 Dec and `LiveCert` returned `True`.** The app treats missing or `Unverified` evidence as WAIT, never as a guess, so how often a live run reaches ACT depends on testnet supply at that moment. See "Try these". Always read the per-leg evidence.
- Verification latency is dominated by the miners and varied from about 9 to 43 seconds in testing.
- US equities only (`STOCK_PRICE_US_EQUITY`).
- Not investment advice. No trades are executed.

## Disclosure

**Related miner.** The authors of this app operate the miner **TelegraphIntent** (miner id `83159274`) on the Telegraph testnet. It serves two of the three intents this app buys: `FACT_CHECK_GENERAL` and `EVENT_OUTCOME_RESOLUTION_GENERAL`. It does not serve `STOCK_PRICE_US_EQUITY`.

**How the app avoids favouring it.**
- Every purchase is an auto-routed `POST /engine/v1/ask` with `intent` and `params`. The app never pins a miner and never calls `/engine/v1/ask/{minerId}`, so Telegraph's ranking alone decides who answers.
- Any leg answered by a miner listed in `OWN_MINER_IDS` (set to `83159274`) is marked `ownMiner: true` in its audit record and counted in `disclosure.legsAnsweredByAuthorsMiner`. The CLI and web UI show a visible tag on that leg.
- The payer wallet is a freshly generated throwaway testnet wallet funded from Circle's public faucet. It is not the miner's wallet.

**What actually happened.** Across the records in `records/`, exactly one leg was answered by TelegraphIntent: the `FACT_CHECK_GENERAL` leg of `2026-12-01T05-33-18…` (Apple headquarters, **ACT** at 0.65). It is flagged `ownMiner: true` and `disclosure.legsAnsweredByAuthorsMiner: 1`, and the UI and CLI mark it. Every other fact-check and event answer came from other miners (`TxLens` id 9002, `FactWire` id 7420, `TradeWire` id 7456, `LiveCert`); every price came from a `CNBC Quote` miner. Records generated before the `ownMiner` flag existed do not carry it; their miner ids are the evidence.

If a request is routed to the authors' miner, that is a legitimate result of the ranking, but it is flagged so reviewers can discount or exclude it. Reviewers should weigh the ACT in that one record accordingly; the IGNORE and WAIT records do not depend on it.

## Deploy on Render

A Render Blueprint is included in [`render.yaml`](render.yaml).

1. Push this repository to GitHub (`.env` is gitignored; never commit a key).
2. In Render: **New, Blueprint**, and select the repo. Render reads `render.yaml`.
3. When prompted, set `EVM_PRIVATE_KEY` to a **separate testnet wallet** and fund it with test USDC (<https://faucet.circle.com>, Base Sepolia; no ETH needed).
4. After deploy, open the service URL. **There is no login:** anyone who opens the site can run a verification, and each run (about $0.03) is paid from that wallet. Only fund it with test USDC you are happy to spend.

**Setting it up by hand instead of the Blueprint.** Create a Web Service (Build `npm install`, Start `npm run serve`) and add these environment variables: `EVM_PRIVATE_KEY` (a separate testnet wallet) and `NODE_VERSION=22`. Optionally `OWN_MINER_IDS=83159274`; everything else has a working default. The server detects Render (`RENDER=true`) and binds `0.0.0.0` on Render's `PORT` by itself. If you see `No open ports detected on 0.0.0.0` in the logs, you are running an older commit that binds only to localhost: push the latest commit, or set `HOST=0.0.0.0` as an environment variable.

**Limits on what a public visitor can spend.** The wallet balance is the real limit. In addition, each run is capped at $0.05 per payment, only one purchase runs at a time, and the server stops buying once it has spent `SPEND_CAP_USDC` since its last restart ($1.00 in the blueprint, about 33 verifications). If reviewers see "Spend cap reached", raise that value or restart the service; if payments fail with a 402, the wallet is out of test USDC.

Notes: the free tier sleeps when idle (the first request can take about a minute), and its filesystem is ephemeral, so runs made on the live site are lost on restart; the committed `records/` return on every deploy. The spend counter also resets on restart.

## Design decisions: intents evaluated and rejected

More intents were not added, because the evidence says they would not improve results. Probes on 1 Dec 2026, about $0.15 in total:

- **`NEWS_SEARCH_GENERAL` as a corroboration leg:** `result_count` came back empty or rejected for 8 of 9 claims, the answers were empty or "No dated matching reports were found", and each call took 10 to 23 seconds. It would add cost and latency with no signal, so it was dropped.
- **Re-asking an empty fact-check:** an immediate repeat returned the identical answer (cached, 10 to 84 ms), so a retry only adds cost.
- **`REGULATORY_FILING_MONITOR`, `TEXT_AUTHENTICITY_CHECK`, `FINANCIAL_DATA`:** the miners listed for these are mostly unrelated providers (Federal Register, OpenAlex, Wayback, World Bank), so they were not tried.
- **Pinning a miner** (`/engine/v1/ask/{minerId}`) would work around a weak fact-check ranking, but it would end the guarantee that Telegraph's ranking alone decides who answers, and it is exactly what the disclosure above rules out.

Coverage of a claim in the news is also not evidence that the claim is true, so a corroboration leg must never be allowed to upgrade a result to ACT.

## Submission checklist

- [ ] Star <https://github.com/telegraphprotocol/bounties> and give your GitHub username in the submission (required).
- [ ] Fill in `[TEAM / CONTACT]` above. The Disclosure section is written; confirm it is accurate for your team and repeat it in the submission form.
- [ ] Commit real `records/` from live runs as evidence.
- [ ] Record a 2 to 5 minute demo: problem, Telegraph request, miner and receipt evidence, observed cost, decision, how to try it.
