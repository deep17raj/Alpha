import React from "react";
import { C, FONT, MONO } from "./theme.js";
import { Backdrop, BrowserFrame, Card, Chip, Footer, Ic, Pop, RealTag, Still, Tile, VideoSegs, ease, useSp, useTime } from "./ui.jsx";
import data from "./data.json";

const live = data.live;
const short = (s, a = 10, b = 6) => (s && s.length > a + b + 1 ? `${s.slice(0, a)}…${s.slice(-b)}` : s);

/* ------------------------------------------------------------------ S4: live run (real footage) */
export const S4Live = () => {
  const t = useTime();
  const W = 1400;
  const step = t < 10 ? 0 : t < 14.8 ? 1 : t < 25.2 ? 2 : 3;
  const steps = ["1  Claim + ticker", "2  Reference price", "3  Paid purchases", "4  Decision"];
  const cap = t < 4.6 ? null : t < 14.8 ? "Typed into the real app: claim, ticker, reference price, direction" : t < 25.0 ? "Three x402 purchases fire in parallel · $0.01 each · Base Sepolia" : `Decision: ACT · 95% · $${live.costUsd.toFixed(2)} total · ${(live.latencyMs / 1000).toFixed(1)} s`;
  const capKey = t < 4.6 ? 0 : t < 14.8 ? 1 : t < 25.0 ? 2 : 3;
  return (
    <Backdrop variant="light">
      <RealTag />
      <div style={{ position: "absolute", right: 60, top: 36, display: "flex", gap: 10 }}>
        {steps.map((s, i) => (
          <div key={s} style={{ padding: "10px 20px", borderRadius: 999, fontSize: 22, fontWeight: 700, background: i === step ? C.navy : "#fff", color: i === step ? "#fff" : C.soft, border: `1.5px solid ${i === step ? C.navy : C.line}`, transition: "none" }}>{s}</div>
        ))}
      </div>
      <Pop at={0.1} y={30} style={{ position: "absolute", left: (1920 - W) / 2, top: 140 }}>
        <BrowserFrame width={W} label="127.0.0.1:8790 · Alpha Intelligence (the real app)"
          zoom={[
            { t: 0, s: 1, fx: 0.5, fy: 0.5 }, { t: 4.4, s: 1, fx: 0.5, fy: 0.5 },
            { t: 5.4, s: 1.32, fx: 0.3, fy: 0.3 }, { t: 14.2, s: 1.32, fx: 0.3, fy: 0.3 },
            { t: 15.6, s: 1.12, fx: 0.5, fy: 0.9 }, { t: 24.2, s: 1.12, fx: 0.5, fy: 0.9 },
            { t: 25.8, s: 1.38, fx: 0.24, fy: 0.3 }, { t: 40, s: 1.38, fx: 0.24, fy: 0.3 },
          ]}>
          <VideoSegs src="footage/live-run.mp4" width={W} segs={[
            { from: 0, to: 4.8, startFromS: 0, rate: 0.42 },
            { from: 4.8, to: 10.2, startFromS: 2.0, rate: 0.56 },
            { from: 10.2, to: 14.8, startFromS: 5.0, rate: 0.87 },
            { from: 14.8, startFromS: 9.0, rate: 1.1 },
          ]} />
        </BrowserFrame>
      </Pop>
      {cap && (
        <div key={capKey} style={{ position: "absolute", left: 0, right: 0, bottom: 28, display: "flex", justifyContent: "center", opacity: ease(t, [4.6, 14.8, 25.0][Math.max(0, capKey - 1)] ?? 0, ([4.6, 14.8, 25.0][Math.max(0, capKey - 1)] ?? 0) + 0.4) }}>
          <Chip bg={capKey === 3 ? C.actBg : C.ink} color={capKey === 3 ? C.act : "#fff"} border={capKey === 3 ? C.actLine : undefined} style={{ fontSize: 30, padding: "14px 32px" }}>{cap}</Chip>
        </div>
      )}
    </Backdrop>
  );
};

/* ------------------------------------------------------------------ S5: why it decided (real stills) */
const Row = ({ at, icon, title, value, sub, tone = "navy" }) => {
  const col = tone === "act" ? C.act : tone === "wait" ? C.wait : C.navy;
  const bg = tone === "act" ? C.actBg : tone === "wait" ? C.waitBg : C.tint;
  return (
    <Pop at={at} y={22} style={{ marginBottom: 18 }}>
      <Card style={{ padding: "22px 28px", display: "flex", alignItems: "center", gap: 22 }}>
        <Tile name={icon} size={64} bg={bg} color={col} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 22, color: C.soft, fontWeight: 700, letterSpacing: 0.6 }}>{title}</div>
          <div style={{ fontSize: 40, fontWeight: 800, color: col, lineHeight: 1.1 }}>{value}</div>
          {sub && <div style={{ fontSize: 22, color: C.muted, marginTop: 2, fontFamily: MONO }}>{sub}</div>}
        </div>
      </Card>
    </Pop>
  );
};

export const S5Evidence = () => {
  const t = useTime();
  const W = 1180;
  const fc = live.evidence[0], ev = live.evidence[1], pr = live.evidence[2];
  const gauge = ease(t, 7.6, 9.0);
  const phase2 = t > 14.4;
  return (
    <Backdrop variant="light">
      <RealTag text={`REAL RECORD · ${live.id.slice(0, 19)}… · Base Sepolia testnet`} />
      <Pop at={0.1} y={30} style={{ position: "absolute", left: 60, top: 140 }}>
        <BrowserFrame width={W} label={`127.0.0.1 · record ${live.id.slice(0, 19)}…`}
          zoom={[
            { t: 0, s: 1.7, fx: 0.72, fy: 0.3 }, { t: 3.2, s: 1.7, fx: 0.72, fy: 0.3 },
            { t: 3.9, s: 1.7, fx: 0.72, fy: 0.8 }, { t: 5.3, s: 1.7, fx: 0.72, fy: 0.8 },
            { t: 5.9, s: 1.6, fx: 0.25, fy: 0.16 }, { t: 14.2, s: 1.6, fx: 0.25, fy: 0.16 },
            { t: 15.0, s: 1.75, fx: 0.72, fy: 0.42 }, { t: 18.2, s: 1.75, fx: 0.72, fy: 0.42 },
            { t: 19.0, s: 1.75, fx: 0.72, fy: 0.32 }, { t: 40, s: 1.75, fx: 0.72, fy: 0.32 },
          ]}>
          <Still src="stills/live-act.jpg" width={W} from={0} to={5.6} />
          <Still src="stills/live-evidence.jpg" width={W} from={5.4} to={14.6} />
          <Still src="stills/live-act.jpg" width={W} from={14.4} to={18.8} />
          <Still src="stills/live-price.jpg" width={W} from={18.6} />
        </BrowserFrame>
      </Pop>

      <div style={{ position: "absolute", left: 1300, top: 150, width: 560 }}>
        {!phase2 ? (
          <>
            <Row at={0.4} icon="search" title="FACT-CHECK" value={String(fc.result)} sub={`${fc.miner.split(" — ")[0]} #${fc.minerId}`} tone="act" />
            <Row at={3.4} icon="event" title="EVENT RESOLUTION" value={String(ev.result).toUpperCase()} sub="corroborated" tone="act" />
            <Row at={5.6} icon="check" title="SOURCES" value="Agree" sub="fact-check and event point the same way" tone="act" />
            <Pop at={7.4} y={22}>
              <Card style={{ padding: "24px 28px" }}>
                <div style={{ fontSize: 22, color: C.soft, fontWeight: 700, letterSpacing: 0.6 }}>PRICED IN?</div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
                  <span style={{ fontSize: 50, fontWeight: 800, color: C.act }}>+{live.pricedIn.movePct}%</span>
                  <span style={{ fontSize: 26, color: C.muted, fontWeight: 650 }}>vs ±{live.pricedIn.thresholdPct}% line</span>
                </div>
                <div style={{ position: "relative", height: 14, borderRadius: 9, background: C.line2, marginTop: 14 }}>
                  <div style={{ position: "absolute", left: 0, width: "30%", top: 0, bottom: 0, background: C.ignLine, borderRadius: 9 }} />
                  <div style={{ position: "absolute", right: 0, width: "30%", top: 0, bottom: 0, background: C.ignLine, borderRadius: 9 }} />
                  <div style={{ position: "absolute", top: -7, left: `${50 + gauge * 0.7}%`, width: 28, height: 28, borderRadius: 99, background: C.navy, border: "4px solid #fff", boxShadow: "0 3px 10px rgba(20,26,46,.3)", transform: "translateX(-50%)" }} />
                </div>
                <div style={{ fontSize: 22, color: C.muted, marginTop: 12 }}>reference {live.input.refPrice} → price {pr.result.toFixed ? pr.result.toFixed(2) : pr.result}</div>
              </Card>
            </Pop>
          </>
        ) : (
          <>
            <Row at={14.7} icon="user" title="MINER + COST, EVERY LEG" value={`$${fc.costUsd.toFixed(2)} each`} sub={`${fc.miner.split(" — ")[0]} · ${pr.miner.split(" ")[0]}`} />
            <Row at={16.4} icon="hash" title="SIGNAL HASH" value="Verified ✓" sub={`${short(fc.signal, 10, 6)} · re-checked on the node`} tone="act" />
            <Row at={18.4} icon="receipt" title="SETTLEMENT TX" value="On Base Sepolia" sub={short(fc.tx, 12, 6)} />
          </>
        )}
      </div>
      <Footer />
    </Backdrop>
  );
};

/* ------------------------------------------------------------------ S6: replay (real terminal output) */
const CMD = `npm run replay -- records/${live.id}.json`;
const colorize = (line) => {
  if (/^3\/3 signals verified/.test(line)) return { color: "#5be0a8", fontWeight: 800, fontSize: 34 };
  if (/MATCH/.test(line)) return { color: "#5be0a8", fontWeight: 700 };
  if (/^\s*\[ok/.test(line)) return { color: "#c9d4ff" };
  if (/^Stored|^Re-derived/.test(line)) return { color: "#ffffff", fontWeight: 650 };
  return { color: "#8f9bc4" };
};
export const S6Replay = () => {
  const t = useTime();
  const typed = Math.max(0, Math.min(CMD.length, Math.floor((t - 0.4) * 24)));
  const lines = data.replayLive;
  return (
    <Backdrop variant="dark">
      <RealTag dark text="REAL OUTPUT · npm run replay · no purchases" />
      <Pop at={0.1} y={30} style={{ position: "absolute", left: 160, top: 130, width: 1600 }}>
        <div style={{ borderRadius: 26, overflow: "hidden", background: "#0a0f20", boxShadow: "0 50px 90px -30px rgba(0,0,0,.7), 0 0 0 1.5px rgba(255,255,255,.1)" }}>
          <div style={{ height: 50, background: "#161d3a", display: "flex", alignItems: "center", gap: 10, padding: "0 22px" }}>
            {["#ff5f57", "#febc2e", "#28c840"].map((c) => <span key={c} style={{ width: 14, height: 14, borderRadius: 99, background: c }} />)}
            <span style={{ marginLeft: 16, color: "#8f9bc4", fontSize: 20, fontFamily: MONO }}>alpha-intelligence</span>
          </div>
          <div style={{ padding: "26px 40px 30px", fontFamily: MONO, fontSize: 28, lineHeight: 1.55, minHeight: 780 }}>
            <div style={{ color: "#fff" }}><span style={{ color: "#5be0a8" }}>&gt; </span>{CMD.slice(0, typed)}<span style={{ opacity: Math.floor(t * 2.2) % 2 ? 0 : 1, color: "#8fb0ff" }}>▌</span></div>
            <div style={{ marginTop: 8 }}>
              {lines.map((line, i) => {
                const at = 3.3 + i * 0.5;
                const o = ease(t, at, at + 0.2);
                return <div key={i} style={{ opacity: o, whiteSpace: "pre", transform: `translateX(${(1 - o) * 14}px)`, minHeight: 43, ...colorize(line) }}>{line.length > 96 ? `${line.slice(0, 93)}…` : line || " "}</div>;
              })}
            </div>
          </div>
        </div>
      </Pop>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 52, display: "flex", justifyContent: "center", gap: 22 }}>
        {[["Free", 8.2], ["No purchases", 9.0], ["Tamper-evident", 9.8]].map(([c, at], i) => (
          <Pop key={c} at={at} scale={0.8}><Chip bg={i === 0 ? "#8fb0ff" : "rgba(255,255,255,.12)"} color={i === 0 ? "#0e1325" : "#fff"} style={{ fontSize: 32, padding: "12px 30px", fontWeight: 800 }}>{c}</Chip></Pop>
        ))}
      </div>
    </Backdrop>
  );
};
