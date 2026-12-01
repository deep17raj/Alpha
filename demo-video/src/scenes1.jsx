import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { C, FONT, MONO } from "./theme.js";
import { Backdrop, Card, Chip, Footer, Ic, Logo, Pop, Tile, ease, useSp, useTime, OV } from "./ui.jsx";

/* ------------------------------------------------------------------ S1: the problem */
const CHART = (() => {
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const base = 190 + Math.sin(i * 0.55) * 7 + Math.sin(i * 1.3) * 3;
    const jump = i < 24 ? 0 : Math.min(1, (i - 24) / 6) * -120 + (i > 30 ? Math.sin(i * 0.9) * 9 : 0);
    pts.push([i * 12.2, base + jump]);
  }
  return pts;
})();
const PATH = CHART.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");

const dark = { background: "rgba(255,255,255,.06)", border: "1.5px solid rgba(255,255,255,.14)", borderRadius: 28 };

export const S1Problem = () => {
  const t = useTime();
  const draw = ease(t, 1.0, 4.8);
  const price = 48.2 + (49.84 - 48.2) * ease(t, 2.6, 5.0);
  const qOut = ease(t, 12.2, 12.9);
  const clock = 7 + Math.floor(t > 0 ? t : 0);
  const struck = (at) => ease(t, at, at + 0.5);
  return (
    <Backdrop variant="dark">
      <Pop at={0.3} style={{ position: "absolute", left: 90, top: 120, width: 930, ...dark, padding: "34px 40px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <span style={{ background: C.red, color: "#fff", fontWeight: 800, fontSize: 24, padding: "6px 16px", borderRadius: 10, letterSpacing: 1.5 }}>BREAKING</span>
          <span style={{ color: "#9aa7d6", fontSize: 24, fontFamily: MONO }}>09:30:{String(clock).padStart(2, "0")} ET</span>
        </div>
        <div style={{ fontSize: 56, fontWeight: 800, lineHeight: 1.12, marginTop: 20, letterSpacing: -1 }}>ACME Corp. announces major supply deal</div>
        <div style={{ color: "#9aa7d6", fontSize: 26, marginTop: 14 }}>Source: unverified · already everywhere</div>
      </Pop>

      <Pop at={0.9} style={{ position: "absolute", left: 90, top: 470, width: 930, height: 430, ...dark, padding: "30px 40px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span style={{ fontSize: 28, color: "#9aa7d6", fontWeight: 650 }}>ACME</span>
          <span style={{ fontSize: 44, fontWeight: 800, fontFamily: MONO, color: price > 48.4 ? "#3ddc97" : "#fff" }}>${price.toFixed(2)} <span style={{ fontSize: 26 }}>{price > 48.4 ? `+${(((price - 48.2) / 48.2) * 100).toFixed(1)}%` : ""}</span></span>
        </div>
        <svg viewBox="0 0 750 300" width="850" height="310" style={{ marginTop: 6 }}>
          <path d={PATH} fill="none" stroke="#3ddc97" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw} />
        </svg>
      </Pop>
      <div style={{ position: "absolute", left: 90, bottom: 84, fontSize: 20, color: "#7783b0" }}>Illustrative example, not a real company or news item</div>

      {/* three questions */}
      {[["search", "Is it true?", 8.0], ["event", "Did it actually happen?", 9.5], ["trend", "Already priced in?", 11.0]].map(([ic, q, at], i) => (
        <Pop key={q} at={at} extraOpacity={1 - qOut} extraTransform={`translateX(${-qOut * 120}px)`} style={{ position: "absolute", left: 1100, top: 150 + i * 235, width: 720, ...dark, padding: "34px 40px", display: "flex", alignItems: "center", gap: 28 }}>
          <Tile name={ic} size={92} bg="rgba(109,139,255,.2)" color="#a9bbff" />
          <span style={{ fontSize: 52, fontWeight: 800, letterSpacing: -1 }}>{q}</span>
        </Pop>
      ))}

      {/* by hand, no record */}
      <div style={{ position: "absolute", left: 1090, top: 130, width: 740, opacity: ease(t, 12.6, 13.2) }}>
        <div style={{ fontSize: 50, fontWeight: 800, letterSpacing: -1, marginBottom: 8 }}>Checked by hand.</div>
        <div style={{ fontSize: 50, fontWeight: 800, letterSpacing: -1, color: "#ff8a8f", marginBottom: 34 }}>In a hurry.</div>
        {[["What was known?", 16.4], ["Who said it?", 17.8], ["What did it cost?", 19.2]].map(([row, at]) => (
          <Pop key={row} at={at} style={{ ...dark, padding: "26px 34px", marginBottom: 22, display: "flex", alignItems: "center", gap: 22 }}>
            <div style={{ width: 54, height: 54, borderRadius: 16, background: "rgba(229,72,77,.18)", display: "grid", placeItems: "center" }}><Ic name="x" size={32} color="#ff8a8f" stroke={3} /></div>
            <div style={{ position: "relative", fontSize: 40, fontWeight: 700 }}>
              {row}
              <span style={{ position: "absolute", left: 0, top: "52%", height: 4, width: `${struck(at + 0.4) * 100}%`, background: "#ff8a8f", borderRadius: 4 }} />
            </div>
            <span style={{ marginLeft: "auto", fontSize: 28, color: "#ff8a8f", fontWeight: 700 }}>no record</span>
          </Pop>
        ))}
      </div>
    </Backdrop>
  );
};

/* ------------------------------------------------------------------ S2: the solution */
export const S2Solution = () => {
  const t = useTime();
  const intro = useSp(0.15, { damping: 12, stiffness: 100 });
  const shrink = ease(t, 4.3, 5.3);
  const logoSize = 220 - shrink * 140;
  const typed = "Amazon acquired Whole Foods Market in 2017";
  const chars = Math.max(0, Math.min(typed.length, Math.floor((t - 5.4) * 28)));
  return (
    <Backdrop variant="light">
      {/* logo moves from the centre to the header */}
      <div style={{ position: "absolute", left: 90 + (1 - shrink) * (960 - 90 - 380), top: 70 + (1 - shrink) * (330 - 70), display: "flex", alignItems: "center", gap: 28, transform: `scale(${0.6 + 0.4 * intro})`, transformOrigin: "0 50%", opacity: Math.min(1, intro * 1.6) }}>
        <Logo size={logoSize} />
        <div>
          <div style={{ fontSize: 104 - shrink * 46, fontWeight: 800, letterSpacing: -2, lineHeight: 1 }}>Alpha Intelligence</div>
          <div style={{ fontSize: 40 - shrink * 12, color: C.muted, fontWeight: 600, marginTop: 8 }}>Pre-trade claim verification</div>
        </div>
      </div>

      <Pop at={5.0} style={{ position: "absolute", left: 130, top: 250, width: 1660 }}>
        <Card style={{ padding: "30px 44px", display: "flex", alignItems: "center", gap: 30 }}>
          <Tile name="search" size={76} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 22, color: C.soft, fontWeight: 700, letterSpacing: 1 }}>CLAIM</div>
            <div style={{ fontSize: 44, fontWeight: 650 }}>{typed.slice(0, chars)}<span style={{ opacity: Math.floor(t * 2.4) % 2 ? 0 : 1, color: C.navy }}>|</span></div>
          </div>
          <div style={{ fontSize: 22, color: C.soft, fontWeight: 700, letterSpacing: 1 }}>TICKER</div>
          <Chip style={{ fontSize: 40, fontFamily: MONO }}>AMZN</Chip>
        </Card>
      </Pop>

      <div style={{ position: "absolute", left: 130, top: 420, width: 1660, display: "flex", gap: 30 }}>
        {[["search", "Fact-check", "Is it true?", 7.3], ["event", "Event check", "Did it happen?", 8.1], ["trend", "Live price", "Already priced in?", 8.9]].map(([ic, name, sub, at]) => (
          <Pop key={name} at={at} style={{ flex: 1 }}>
            <Card style={{ padding: "28px 32px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                <Tile name={ic} size={72} />
                <div><div style={{ fontSize: 38, fontWeight: 800 }}>{name}</div><div style={{ fontSize: 26, color: C.muted }}>{sub}</div></div>
              </div>
              <div style={{ marginTop: 20, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Chip bg={C.waitBg} color={C.wait} border={C.waitLine} style={{ fontSize: 24, padding: "6px 16px" }}><Ic name="coins" size={24} />$0.01 · paid</Chip>
                <span style={{ fontSize: 22, color: C.soft, fontFamily: MONO }}>via Telegraph</span>
              </div>
            </Card>
          </Pop>
        ))}
      </div>

      <div style={{ position: "absolute", left: 130, top: 700, width: 1660, display: "flex", gap: 26, alignItems: "center" }}>
        <Pop at={11.6}><div style={{ fontSize: 34, fontWeight: 800, color: C.muted, marginRight: 8 }}>One decision</div></Pop>
        {[["check", "ACT", C.act, C.actBg, C.actLine, 12.0], ["clock", "WAIT", C.wait, C.waitBg, C.waitLine, 12.5], ["ban", "IGNORE", C.ign, C.ignBg, C.ignLine, 13.0]].map(([ic, label, col, bg, line, at]) => (
          <Pop key={label} at={at} scale={0.8}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "20px 38px", borderRadius: 24, background: bg, border: `2px solid ${line}`, color: col, fontSize: 52, fontWeight: 800, letterSpacing: 1 }}><Ic name={ic} size={52} stroke={2.4} />{label}</div>
          </Pop>
        ))}
      </div>

      <div style={{ position: "absolute", left: 130, top: 880, display: "flex", gap: 26 }}>
        <Pop at={14.0}><Chip style={{ fontSize: 32, padding: "14px 28px" }}><Ic name="receipt" size={34} />A receipt behind every input</Chip></Pop>
        <Pop at={15.4}><Chip bg={C.ink} color="#fff" style={{ fontSize: 32, padding: "14px 28px" }}><Ic name="lock" size={34} />It never places a trade</Chip></Pop>
      </div>
      <Footer />
    </Backdrop>
  );
};

/* ------------------------------------------------------------------ S3: every answer is paid for */
const Arrow = ({ at, dir, y, label, sub, accent = "#8fb0ff", icon, align = "center" }) => {
  const t = useTime();
  const p = ease(t, at, at + 0.9);
  const x0 = 640, x1 = 1280;
  const dotX = dir === "r" ? x0 + (x1 - x0) * p : x1 - (x1 - x0) * p;
  const s = useSp(at, { damping: 14 });
  return (
    <div style={{ opacity: Math.min(1, Math.max(0, s) * 1.6) }}>
      <div style={{ position: "absolute", left: x0, top: y, width: x1 - x0, height: 6, borderRadius: 6, background: "rgba(255,255,255,.14)" }} />
      <div style={{ position: "absolute", left: dir === "r" ? x0 : dotX, top: y, width: dir === "r" ? (x1 - x0) * p : (x1 - dotX), height: 6, borderRadius: 6, background: accent }} />
      <div style={{ position: "absolute", left: dotX - 16, top: y - 13, width: 32, height: 32, borderRadius: 99, background: accent, boxShadow: `0 0 0 10px ${accent}33` }} />
      <div style={{ position: "absolute", left: x0, top: y - 84, width: x1 - x0, textAlign: align }}>
        <div style={{ fontSize: 38, fontWeight: 800, display: "inline-flex", gap: 14, alignItems: "center" }}>{icon && <Ic name={icon} size={38} color={accent} />}{label}</div>
        <div style={{ fontSize: 24, color: "#a7b3dd", fontFamily: MONO, marginTop: 2 }}>{sub}</div>
      </div>
    </div>
  );
};

const VALIDATORS = Array.from({ length: 64 }, (_, i) => {
  const a = (i / 64) * Math.PI * 2 - Math.PI / 2;
  return { a, r: 6 + ((i * 37) % 11) * 1.5, ph: i * 0.37 };
});

export const S3Pay = () => {
  const t = useTime();
  const f = useCurrentFrame();
  const phase1 = 1 - ease(t, 19.1, 19.8);
  const phase2 = ease(t, 19.5, 20.3);
  const stamp = useSp(7.1, { damping: 9, stiffness: 160 });
  const coin = ease(t, 10.6, 11.6);
  return (
    <Backdrop variant="navy">
      {/* ---- phase 1: the x402 handshake ---- */}
      <div style={{ opacity: phase1 }}>
        <Pop at={0.2} style={{ position: "absolute", left: 90, top: 70 }}>
          <div style={{ fontSize: 28, color: "#9db2ff", fontWeight: 800, letterSpacing: 3 }}>PAY PER ANSWER · x402</div>
          <div style={{ fontSize: 100, fontWeight: 800, letterSpacing: -3, lineHeight: 1.02 }}>Every answer is <span style={{ color: "#8fb0ff" }}>bought.</span></div>
        </Pop>

        <Pop at={2.8} style={{ position: "absolute", left: 90, top: 340, width: 500, height: 520, background: "rgba(255,255,255,.07)", border: "1.5px solid rgba(255,255,255,.16)", borderRadius: 32, padding: 36 }}>
          <Tile name="wallet" size={96} bg="rgba(143,176,255,.22)" color="#b7caff" />
          <div style={{ fontSize: 50, fontWeight: 800, marginTop: 22 }}>The agent</div>
          <div style={{ fontSize: 26, color: "#a7b3dd", marginTop: 6 }}>holds its own wallet</div>
          <div style={{ marginTop: 28, display: "flex", flexDirection: "column", gap: 14 }}>
            <Chip bg="rgba(255,255,255,.1)" color="#dfe6ff" style={{ fontSize: 24 }}><Ic name="lock" size={26} />Max $0.05 per payment</Chip>
            <Chip bg="rgba(255,255,255,.1)" color="#dfe6ff" style={{ fontSize: 24 }}><Ic name="globe" size={26} />Base Sepolia · test USDC</Chip>
          </div>
        </Pop>
        <Pop at={2.8} style={{ position: "absolute", left: 1330, top: 340, width: 500, height: 520, background: "rgba(255,255,255,.07)", border: "1.5px solid rgba(255,255,255,.16)", borderRadius: 32, padding: 36 }}>
          <Tile name="shield" size={96} bg="rgba(143,176,255,.22)" color="#b7caff" />
          <div style={{ fontSize: 50, fontWeight: 800, marginTop: 22 }}>Telegraph</div>
          <div style={{ fontSize: 26, color: "#a7b3dd", marginTop: 6 }}>routes to a miner, names the price</div>
          <div style={{ marginTop: 28, padding: "18px 22px", borderRadius: 20, background: "rgba(255,255,255,.1)", fontSize: 26, color: "#dfe6ff", display: "flex", gap: 14, alignItems: "center" }}><Ic name="user" size={30} />Miner answers</div>
        </Pop>

        <Arrow at={3.7} dir="r" y={440} label="Ask for a fact-check" sub="POST /engine/v1/ask · FACT_CHECK_GENERAL" />
        <Arrow at={6.6} dir="l" y={580} align="left" label="402 Payment Required" sub="amount 10000 · eip155:84532" accent="#ffcf5a" />
        <Arrow at={9.6} dir="r" y={720} label="Signed x402 payment" sub="EIP-3009 authorization · capped at $0.05" accent="#5be0a8" icon="coins" />
        <Arrow at={12.9} dir="l" y={860} label="Answer + receipt" sub="signal hash · settlement tx on-chain" accent="#8fb0ff" icon="receipt" />

        {/* the price stamp */}
        <div style={{ position: "absolute", left: 1100, top: 504, transform: `scale(${0.4 + 0.6 * Math.min(1.15, stamp)}) rotate(${-8 + 8 * Math.min(1, stamp)}deg)`, opacity: Math.min(1, Math.max(0, stamp) * 2), zIndex: 3 }}>
          <div style={{ background: "#ffcf5a", color: "#3b2f00", fontSize: 52, fontWeight: 900, padding: "4px 26px", borderRadius: 20, fontFamily: MONO, boxShadow: "0 18px 40px -12px rgba(255,207,90,.6)" }}>$0.01</div>
        </div>
        {/* the coin that moves with the payment */}
        <div style={{ position: "absolute", left: 640 + 600 * coin, top: 686, width: 66, height: 66, borderRadius: 99, background: "#5be0a8", color: "#06382a", display: "grid", placeItems: "center", fontSize: 30, fontWeight: 900, opacity: coin > 0 && coin < 1 ? 1 : 0, boxShadow: "0 0 0 12px rgba(91,224,168,.25)" }}>$</div>

        <div style={{ position: "absolute", left: 0, right: 0, bottom: 40, display: "flex", justifyContent: "center", gap: 26 }}>
          {[["No subscription", 14.6], ["No API key", 16.0], ["Money moves first", 17.4]].map(([c, at], i) => (
            <Pop key={c} at={at} scale={0.8}><Chip bg={i === 2 ? "#8fb0ff" : "rgba(255,255,255,.12)"} color={i === 2 ? "#0e1325" : "#fff"} style={{ fontSize: 40, padding: "16px 36px", fontWeight: 800 }}>{c}</Chip></Pop>
          ))}
        </div>
      </div>

      {/* ---- phase 2: who answers, and who keeps the ranking honest ---- */}
      <div style={{ opacity: phase2 }}>
        <Pop at={19.9} style={{ position: "absolute", left: 90, top: 80, width: 860 }}>
          <div style={{ fontSize: 28, color: "#9db2ff", fontWeight: 800, letterSpacing: 3 }}>WHO ANSWERS?</div>
          <div style={{ fontSize: 78, fontWeight: 800, letterSpacing: -2, lineHeight: 1.04 }}>Telegraph decides.<br /><span style={{ color: "#8fb0ff" }}>The app never picks.</span></div>
        </Pop>
        <div style={{ position: "absolute", left: 90, top: 400, width: 860 }}>
          {[["#1", "Highest-ranked miner", "answers", true, 21.4], ["#2", "Other registered miners", "", false, 21.9], ["#3", "Other registered miners", "", false, 22.3], ["#4", "Other registered miners", "", false, 22.7]].map(([n, name, tag, top, at]) => (
            <Pop key={n} at={at} y={20} style={{ marginBottom: 18 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 24, padding: "22px 30px", borderRadius: 24, background: top ? "#8fb0ff" : "rgba(255,255,255,.07)", color: top ? "#0e1325" : "#c1cbef", border: top ? "none" : "1.5px solid rgba(255,255,255,.12)", transform: top ? `scale(${1 + 0.03 * Math.sin(Math.max(0, t - 22) * 4)})` : "none" }}>
                <span style={{ fontSize: 44, fontWeight: 900, fontFamily: MONO, width: 80 }}>{n}</span>
                <span style={{ fontSize: 38, fontWeight: 800 }}>{name}</span>
                {tag && <span style={{ marginLeft: "auto", fontSize: 26, fontWeight: 800 }}>{tag}</span>}
              </div>
            </Pop>
          ))}
          <div style={{ fontSize: 22, color: "#7f8cba", marginTop: 6 }}>Illustrative ranking. Ranks are per intent and change over time.</div>
        </div>

        {/* validator ring: the staking part belongs to the Telegraph network */}
        <div style={{ position: "absolute", left: 1000, top: 150, width: 820, height: 820 }}>
          <div style={{ opacity: ease(t, 26.2, 26.9) }}>
            <svg viewBox="-420 -420 840 840" width="820" height="820">
              {VALIDATORS.map((v, i) => {
                const pulse = 1 + 0.35 * Math.max(0, Math.sin(t * 3 - v.ph));
                return <circle key={i} cx={Math.cos(v.a) * 330} cy={Math.sin(v.a) * 330} r={v.r * pulse * ease(t, 26.3 + i * 0.012, 26.9 + i * 0.012)} fill={i % 3 === 0 ? "#ffcf5a" : "#8fb0ff"} opacity={0.9} />;
              })}
              <circle cx="0" cy="0" r="205" fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="2" strokeDasharray="6 10" />
            </svg>
          </div>
          <div style={{ position: "absolute", left: 130, top: 270, width: 560, textAlign: "center", opacity: ease(t, 26.8, 27.5) }}>
            <div style={{ fontSize: 30, color: "#ffcf5a", fontWeight: 800, letterSpacing: 2 }}>STAKED VALIDATORS</div>
            <div style={{ fontSize: 54, fontWeight: 800, lineHeight: 1.08, marginTop: 8 }}>finalize the ranking</div>
            <div style={{ fontSize: 26, color: "#b7c3ec", marginTop: 14 }}>stake-weighted median · 43 of 64 to finalize</div>
            <Chip bg="rgba(255,255,255,.12)" color="#dfe6ff" style={{ fontSize: 24, marginTop: 20 }}>Telegraph network, not this app</Chip>
          </div>
        </div>
      </div>
    </Backdrop>
  );
};
