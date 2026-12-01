# Alpha Intelligence: demo video script

**Length:** about 3:15. **Voice:** Kokoro-82M, `af_heart` (the engine behind the `mcp-kokoro-tts` server). **Style:** the app's own palette (navy `#2c4799`, neutral surfaces, tinted ACT / WAIT / IGNORE), spring-pop cards and flat icons for the motion graphics.

**Rule for this video:** everything that shows the app is **real footage or a real still** of the running app, plus the real output of `npm run replay`. Motion graphics only explain; the numbers on screen come from the saved records. The one illustrative element is the ACME headline in scene 1, labelled as such.

| # | Scene | On screen | Narration (verbatim) |
|---|---|---|---|
| 1 | **The problem** (dark) | An illustrative breaking-news card, a price chart that spikes, three question cards, then "Checked by hand. In a hurry." with three crossed-out rows. | At nine thirty, a headline hits the wire, and a stock starts to move. Every trading desk asks the same three questions: is it true? Did it actually happen? And has the price already moved? Today, someone answers that by hand, in a hurry. And afterwards, nothing records what was known, who said it, or what it cost. |
| 2 | **The solution** | Logo reveal, a claim typing into the input, three $0.01 check cards, then ACT / WAIT / IGNORE. | Meet Alpha Intelligence, a pre-trade verification agent. You give it a claim and a ticker. It buys three independent checks through Telegraph, and returns one decision: act, wait, or ignore, with a receipt behind every input. It never places a trade. |
| 3 | **Every answer is paid for** (the highlighted part) | An animated x402 handshake: ask, `402 Payment Required` with a `$0.01` stamp, signed payment, answer plus receipt. Chips: No subscription, No API key, Money moves first. Then a miner ranking, and a ring of validators. | Here is the part that matters. Every answer is bought, not assumed. The agent asks Telegraph for a fact-check. Telegraph names a price: one cent. The agent signs an x four oh two payment from its own wallet, and only then does a miner answer. No subscription. No API key. Money moves first. Telegraph routes each request to the highest ranked miner, so this app never picks who answers. And behind that ranking, the network's validators use a stake weighted median to finalize the results. |
| 4 | **Live run** (real footage) | The real app: click the example, type the reference price, choose Up, press Verify, three purchases complete, ACT 95%. | Let's run it live, on Base Sepolia testnet. The claim: Amazon acquired Whole Foods Market in 2017. Ticker, A M Z N. I add a reference price of two fifty eight, and the direction: up. Verify. Three purchases fire in parallel: a fact-check, an event check, and a live price. Each is paid for in test U S D C. About nine seconds later, we have a decision. Act, ninety five percent confidence. |
| 5 | **Why it decided** (real stills) | Zooms on the real evidence cards beside a checklist: True, YES, sources agree, +0.04% against a 3% line, then miner, cost, signal hash, settlement tx. | Here is why. The fact-check says true. The event is confirmed. The two sources agree. And the price has moved point oh four percent against the reference, far below the three percent line that would mean it is already priced in. Every card shows the miner, the cost, a signal hash verified against the node, and the settlement transaction on chain. |
| 6 | **Reproduce it free** (real output) | A terminal running `npm run replay` on the live record: `3/3 signals verified. No purchases were made.` | And none of this is a black box. The replay command re-derives the decision from the stored evidence, and re-checks every signal against the node. Three of three verified. No purchases. |
| 7 | **Measured, never guessed** (real stills) | The follow-up card: +1.82% since the decision. Then the real history with ACT, WAIT and IGNORE rows. | The app also tracks what happens next. For a record from November twenty ninth, one more cent buys a fresh price: plus one point eight two percent since the decision. A measured price change, not a claim of edge. And when no miner can verify a claim, the app says wait. It never guesses. The history shows those too. |
| 8 | **How it helps** | Four stat cards: audit trail, 3 receipts, about 9 seconds, $0.03. Mission 05 badge. | For a trading desk or a compliance team, that is an audit trail: what was known, from whom, at what cost, in seconds. About three cents a decision. Built for Mission five, conflict intelligence. |
| 9 | **Try it + disclosure** | Four commands, "Testnet only", a disclosure card, then the end card. | Try it yourself: clone the repo, run npm install, fund a test wallet from Circle's faucet, and run npm run serve. Testnet only. One disclosure: the authors also operate a miner on this network, and the app flags any answer it provides. Alpha Intelligence. Verify before you act. |

## About "staking"

The app does not stake anything. The closest true thing, and what scene 3 highlights, is **pay-per-answer**: every check is bought with an x402 payment and comes back with a receipt and a signal hash. The one line about staking ("the network's validators use a stake weighted median to finalize the results", and the validator ring on screen) describes **Telegraph's own validator network** and is labelled "Telegraph network, not this app". To drop it, delete the last sentence of scene 3's second line in `script.json` and regenerate that scene's audio.

## Honest labels on screen

- "REAL APP · RECORDED LIVE · Base Sepolia testnet" on the live run and "REAL RECORD · <id>" on the evidence scenes.
- The ACME example in scene 1 and the ranking list in scene 3 are marked illustrative.
- No accuracy or prediction claims: the follow-up is described as a measurement, not a claim of edge.

## Rebuilding it

```powershell
cd demo-video
npm install
uvx --python 3.12 --from mcp-kokoro-tts python scripts/gen_voice.py     # narration from script.json
node scripts/capture.mjs live       # real footage; costs about $0.03 for one paid run
node scripts/capture.mjs saved      # real footage of a saved record (free)
npm run studio                      # preview
npm run render                      # out/alpha-intelligence-demo.mp4
```
