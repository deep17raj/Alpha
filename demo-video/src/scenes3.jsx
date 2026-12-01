import React from "react";
import { C, FONT, MONO } from "./theme.js";
import { Backdrop, BrowserFrame, Card, Chip, Footer, Ic, Logo, Pop, RealTag, Still, Tile, ease, useSp, useTime } from "./ui.jsx";
import data from "./data.json";

const fu = data.followUp;

/* ------------------------------------------------------------------ S7: measured, never guessed */
export const S7Followup = () => {
  const t = useTime();
  const W = 1180;
  const count = ease(t, 2.2, 5.0) * fu.movePct;
  const part2 = t > 13.4;
  return (
    <Backdrop variant="light">
      <RealTag text={`REAL RECORD · 2026-11-29T19-58-49… · Base Sepolia testnet`} />
      <Pop at={0.1} y={30} style={{ position: "absolute", left: 60, top: 140 }}>
        <BrowserFrame width={W} label="127.0.0.1 · saved audit records"
          zoom={[
            { t: 0, s: 1.05, fx: 0.5, fy: 0.5 }, { t: 1.2, s: 1.55, fx: 0.2, fy: 0.62 }, { t: 12.6, s: 1.55, fx: 0.2, fy: 0.62 },
            { t: 14.0, s: 1.08, fx: 0.4, fy: 0.45 }, { t: 40, s: 1.08, fx: 0.4, fy: 0.45 },
          ]}>
          <Still src="stills/hero-follow.jpg" width={W} from={0} to={13.8} />
          <Still src="stills/hist-list.jpg" width={W} from={13.4} />
        </BrowserFrame>
      </Pop>

      <div style={{ position: "absolute", left: 1300, top: 150, width: 560 }}>
        {!part2 ? (
          <>
            <Pop at={1.6} y={20}>
              <div style={{ fontSize: 24, color: C.soft, fontWeight: 800, letterSpacing: 1.2 }}>PRICE CHANGE SINCE THE DECISION</div>
              <div style={{ fontSize: 160, fontWeight: 900, letterSpacing: -5, color: C.navy, lineHeight: 1.05 }}>+{count.toFixed(2)}%</div>
            </Pop>
            <Pop at={4.4} y={20}>
              <Card style={{ padding: "22px 28px", marginTop: 12 }}>
                <div style={{ fontSize: 46, fontWeight: 800, fontFamily: MONO }}>${fu.from} <span style={{ color: C.soft }}>→</span> ${fu.to}</div>
                <div style={{ fontSize: 26, color: C.muted, marginTop: 6 }}>{fu.hours.toFixed(1)} hours later · one more cent</div>
              </Card>
            </Pop>
            <Pop at={7.0} y={20}>
              <div style={{ fontSize: 22, color: C.muted, marginTop: 20, lineHeight: 1.45 }}>
                <div><b style={{ color: C.ink }}>Decision price:</b> 29 Nov 19:58 UTC · weekend, Friday's close</div>
                <div><b style={{ color: C.ink }}>Measured price:</b> 1 Dec 12:46 UTC · US market closed, last close</div>
              </div>
            </Pop>
            <Pop at={9.6} scale={0.85}><Chip bg={C.ink} color="#fff" style={{ fontSize: 30, padding: "14px 30px", marginTop: 26 }}><Ic name="alert" size={30} />A measurement, not a claim of edge</Chip></Pop>
          </>
        ) : (
          <>
            <Pop at={13.9} y={20}><div style={{ fontSize: 24, color: C.soft, fontWeight: 800, letterSpacing: 1.2, marginBottom: 14 }}>REAL HISTORY</div></Pop>
            {[["ACT", "substantiated, not priced in", C.act, C.actBg, C.actLine, "check", 14.4], ["WAIT", "no miner could verify it", C.wait, C.waitBg, C.waitLine, "clock", 15.6], ["IGNORE", "already priced in, or false", C.ign, C.ignBg, C.ignLine, "ban", 16.8]].map(([label, sub, col, bg, line, ic, at]) => (
              <Pop key={label} at={at} y={22} style={{ marginBottom: 18 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 22, padding: "22px 30px", borderRadius: 26, background: bg, border: `2px solid ${line}` }}>
                  <Ic name={ic} size={58} color={col} stroke={2.4} />
                  <div><div style={{ fontSize: 50, fontWeight: 900, color: col, letterSpacing: 1, lineHeight: 1 }}>{label}</div><div style={{ fontSize: 24, color: C.muted, marginTop: 4 }}>{sub}</div></div>
                </div>
              </Pop>
            ))}
            <Pop at={18.4} scale={0.85}><Chip bg={C.ink} color="#fff" style={{ fontSize: 30, padding: "14px 30px", marginTop: 8 }}>It never guesses</Chip></Pop>
          </>
        )}
      </div>
      <Footer />
    </Backdrop>
  );
};

/* ------------------------------------------------------------------ S8: how it helps */
const Stat = ({ at, big, label, sub, bg, color, line, icon, w = 530, h = 340 }) => (
  <Pop at={at} y={50} scale={0.92}>
    <div style={{ width: w, height: h, borderRadius: 40, background: bg, color, border: line ? `2px solid ${line}` : "none", padding: "36px 40px", boxShadow: "0 40px 60px -40px rgba(20,26,46,.45)", position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", right: 30, top: 30, opacity: 0.9 }}><Ic name={icon} size={70} color={color} stroke={1.6} /></div>
      <div style={{ fontSize: 84, fontWeight: 900, letterSpacing: -3, lineHeight: 1, marginTop: 70 }}>{big}</div>
      <div style={{ fontSize: 38, fontWeight: 800, marginTop: 14 }}>{label}</div>
      <div style={{ fontSize: 25, opacity: 0.8, marginTop: 6, lineHeight: 1.25 }}>{sub}</div>
    </div>
  </Pop>
);

export const S8Help = () => {
  const t = useTime();
  return (
    <Backdrop variant="light">
      <Pop at={0.2} style={{ position: "absolute", left: 100, top: 150, width: 640 }}>
        <div style={{ fontSize: 28, color: C.navy, fontWeight: 800, letterSpacing: 3 }}>HOW IT HELPS</div>
        <div style={{ fontSize: 108, fontWeight: 900, letterSpacing: -4, lineHeight: 1.0, marginTop: 10 }}>An audit trail,<br /><span style={{ color: C.navy }}>in seconds.</span></div>
      </Pop>
      <div style={{ position: "absolute", left: 100, top: 560, display: "flex", gap: 18, flexDirection: "column" }}>
        <Pop at={0.7}><Chip style={{ fontSize: 36, padding: "16px 34px" }}><Ic name="trend" size={38} />Trading desks</Chip></Pop>
        <Pop at={1.3}><Chip style={{ fontSize: 36, padding: "16px 34px" }}><Ic name="shield" size={38} />Compliance teams</Chip></Pop>
        <Pop at={10.4} scale={0.85}><Chip bg={C.ink} color="#fff" style={{ fontSize: 34, padding: "16px 34px", marginTop: 20 }}>Mission 05 · Conflict Intelligence</Chip></Pop>
      </div>
      <div style={{ position: "absolute", left: 800, top: 170, display: "grid", gridTemplateColumns: "530px 530px", gap: 30 }}>
        <Stat at={3.4} big="Audit trail" label="Who said what" sub="what was known, from whom, at what cost" bg={C.navy} color="#fff" icon="receipt" />
        <Stat at={5.2} big="3 receipts" label="per decision" sub="signal hash + settlement tx on each leg" bg="#fff" color={C.ink} line={C.line} icon="hash" />
        <Stat at={7.4} big="~9 s" label="to a decision" sub={`live run: ${(data.live.latencyMs / 1000).toFixed(1)} seconds`} bg={C.actBg} color={C.act} line={C.actLine} icon="timer" />
        <Stat at={9.0} big="$0.03" label="per decision" sub="three x402 purchases at $0.01 each" bg={C.ink} color="#fff" icon="coins" />
      </div>
    </Backdrop>
  );
};

/* ------------------------------------------------------------------ S9: try it + disclosure */
export const S9Try = () => {
  const t = useTime();
  const fin = ease(t, 16.6, 17.4);
  const main = 1 - fin;
  const steps = [["git clone <the repo>", "terminal", 0.6], ["npm install", "terminal", 2.2], ["fund a test wallet", "faucet.circle.com · Base Sepolia · no ETH needed", 4.0], ["npm run serve", "open http://127.0.0.1:8787", 6.2]];
  return (
    <Backdrop variant="navy">
      <div style={{ opacity: main }}>
        <Pop at={0.1} style={{ position: "absolute", left: 100, top: 90 }}>
          <div style={{ fontSize: 28, color: "#9db2ff", fontWeight: 800, letterSpacing: 3 }}>TRY IT YOURSELF</div>
          <div style={{ fontSize: 96, fontWeight: 900, letterSpacing: -3 }}>Four commands.</div>
        </Pop>
        <div style={{ position: "absolute", left: 100, top: 330, width: 1000 }}>
          {steps.map(([cmd, sub, at], i) => (
            <Pop key={cmd} at={at} y={26} style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 26, padding: "24px 34px", borderRadius: 26, background: "rgba(255,255,255,.08)", border: "1.5px solid rgba(255,255,255,.16)" }}>
                <div style={{ width: 58, height: 58, borderRadius: 99, background: "#8fb0ff", color: "#0e1325", display: "grid", placeItems: "center", fontSize: 32, fontWeight: 900 }}>{i + 1}</div>
                <div><div style={{ fontSize: 40, fontFamily: MONO, fontWeight: 700 }}>{cmd}</div>{sub !== "terminal" && <div style={{ fontSize: 24, color: "#b7c3ec", marginTop: 2 }}>{sub}</div>}</div>
              </div>
            </Pop>
          ))}
        </div>
        <Pop at={8.0} scale={0.85} style={{ position: "absolute", left: 100, top: 880 }}>
          <Chip bg="#ffcf5a" color="#3b2f00" style={{ fontSize: 36, padding: "16px 36px", fontWeight: 900 }}><Ic name="globe" size={38} />Testnet only</Chip>
        </Pop>
        <Pop at={10.2} y={40} style={{ position: "absolute", left: 1200, top: 330, width: 620 }}>
          <div style={{ borderRadius: 32, padding: "34px 38px", background: "rgba(255,255,255,.1)", border: "1.5px solid rgba(255,255,255,.22)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}><Tile name="user" size={74} bg="rgba(143,176,255,.25)" color="#b7caff" /><div style={{ fontSize: 40, fontWeight: 800 }}>Disclosure</div></div>
            <div style={{ fontSize: 30, lineHeight: 1.4, color: "#dfe6ff", marginTop: 20 }}>The authors also operate a miner on this network. The app flags any answer it provides.</div>
          </div>
        </Pop>
      </div>

      <div style={{ opacity: fin, position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 30, transform: `scale(${0.94 + 0.06 * fin})` }}>
        <Logo size={190} />
        <div style={{ fontSize: 130, fontWeight: 900, letterSpacing: -4 }}>Alpha Intelligence</div>
        <div style={{ fontSize: 66, fontWeight: 700, color: "#8fb0ff" }}>Verify before you act.</div>
        <div style={{ display: "flex", gap: 20, marginTop: 10 }}>
          <Chip bg="rgba(255,255,255,.12)" color="#dfe6ff" style={{ fontSize: 28 }}>Telegraph Hackathon Season II</Chip>
          <Chip bg="rgba(255,255,255,.12)" color="#dfe6ff" style={{ fontSize: 28 }}>Apps &amp; Agents · Mission 05</Chip>
          <Chip bg="rgba(255,255,255,.12)" color="#dfe6ff" style={{ fontSize: 28 }}>Base Sepolia testnet</Chip>
        </div>
      </div>
    </Backdrop>
  );
};
