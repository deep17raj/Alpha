import React from "react";
import { AbsoluteFill, Easing, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT, MONO } from "./theme.js";

/** Frames at the start of every scene that overlap the previous scene's fade. */
export const OV = 10;

/** Seconds since this scene's narration began (narration starts OV frames into the scene). */
export const useTime = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (f - OV) / fps;
};

export const useSp = (startS, cfg = {}) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - OV - Math.round(startS * fps), fps, config: { damping: cfg.damping ?? 16, stiffness: cfg.stiffness ?? 120, mass: cfg.mass ?? 0.8 } });
};

export const ease = (t, a, b, from = 0, to = 1) =>
  interpolate(t, [a, b], [from, to], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.2, 0.8, 0.2, 1) });

/** Springs in at `at` seconds. `style` is layout only; extraOpacity/extraTransform compose with the animation. */
export const Pop = ({ at = 0, y = 26, scale = 0.96, style, extraOpacity = 1, extraTransform = "", children }) => {
  const s = useSp(at);
  return (
    <div style={{ ...style, opacity: Math.min(1, Math.max(0, s) * 1.5) * extraOpacity, transform: `${extraTransform} translateY(${(1 - s) * y}px) scale(${scale + (1 - scale) * s})` }}>{children}</div>
  );
};

const PATHS = {
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  event: '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="m9 16 2 2 4-4"/>',
  trend: '<path d="M22 7 13.5 15.5 8.5 10.5 2 17"/><path d="M16 7h6v6"/>',
  coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
  check: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  tick: '<path d="M20 6 9 17l-5-5"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
  hash: '<line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/>',
  ext: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  timer: '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',
  user: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
};

export const Ic = ({ name, size = 28, color = "currentColor", stroke = 2 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }} dangerouslySetInnerHTML={{ __html: PATHS[name] || "" }} />
);

export const Logo = ({ size = 84 }) => (
  <div style={{ width: size, height: size, borderRadius: size * 0.28, background: C.navy, display: "grid", placeItems: "center", boxShadow: `0 ${size * 0.18}px ${size * 0.4}px -${size * 0.12}px rgba(44,71,153,.7)` }}>
    <Ic name="shield" size={size * 0.56} color="#fff" stroke={2} />
  </div>
);

export const Tile = ({ name, size = 64, bg = C.tint, color = C.navy }) => (
  <div style={{ width: size, height: size, borderRadius: size * 0.3, background: bg, display: "grid", placeItems: "center", flex: "none" }}>
    <Ic name={name} size={size * 0.5} color={color} />
  </div>
);

export const Card = ({ style, children }) => (
  <div style={{ background: C.card, border: `1.5px solid ${C.line}`, borderRadius: 28, boxShadow: "0 24px 50px -30px rgba(20,26,46,.35)", ...style }}>{children}</div>
);

export const Chip = ({ children, bg = C.tint, color = C.navy, border, style }) => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: "10px 20px", borderRadius: 999, background: bg, color, fontWeight: 650, fontSize: 26, border: border ? `1.5px solid ${border}` : "none", ...style }}>{children}</span>
);

export const Backdrop = ({ variant = "light", children }) => {
  const bg = variant === "dark" ? `radial-gradient(1200px 700px at 15% 0%, ${C.deep3}, ${C.deep} 62%)`
    : variant === "navy" ? `radial-gradient(1100px 700px at 80% 0%, #2f4aa6, ${C.deep2} 70%)`
    : `radial-gradient(900px 520px at 90% -5%, rgba(44,71,153,.10), transparent 60%), ${C.bg}`;
  return <AbsoluteFill style={{ background: bg, fontFamily: FONT, color: variant === "light" ? C.ink : "#fff" }}>{children}</AbsoluteFill>;
};

/** Persistent honesty label on every scene that shows real captures. */
export const RealTag = ({ text = "REAL APP · RECORDED LIVE · Base Sepolia testnet", dark = false }) => {
  const t = useTime();
  const o = ease(t, 0.2, 0.7);
  return (
    <div style={{ position: "absolute", left: 60, top: 44, opacity: o, display: "flex", alignItems: "center", gap: 12, fontSize: 22, fontWeight: 650, letterSpacing: 0.4, color: dark ? "#c7d2f5" : C.muted }}>
      <span style={{ width: 14, height: 14, borderRadius: 99, background: "#22a06b", boxShadow: "0 0 0 6px rgba(34,160,107,.2)" }} />
      {text}
    </div>
  );
};

export const Footer = ({ dark = false, right }) => (
  <div style={{ position: "absolute", left: 60, right: 60, bottom: 34, display: "flex", justifyContent: "space-between", fontSize: 20, color: dark ? "#8f9bc4" : C.soft, fontWeight: 600 }}>
    <span>Alpha Intelligence · Telegraph Hackathon Season II · Apps &amp; Agents · Mission 05</span>
    <span style={{ fontFamily: MONO }}>{right}</span>
  </div>
);

/** Window chrome around real footage, with optional zoom keyframes: [{t, s, fx, fy}] (focus point in 0..1). */
export const BrowserFrame = ({ width = 1500, zoom = [], label = "127.0.0.1 · Alpha Intelligence", style, children }) => {
  const t = useTime();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const h = (width * 9) / 16;
  const key = (prop) => {
    if (!zoom.length) return prop === "s" ? 1 : 0.5;
    const xs = zoom.map((z) => z.t), ys = zoom.map((z) => z[prop]);
    return interpolate(t, xs, ys, { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.45, 0, 0.2, 1) });
  };
  const s = key("s"), fx = key("fx"), fy = key("fy");
  const tx = Math.min(0, Math.max(width * (1 - s), width * (0.5 - s * fx)));
  const ty = Math.min(0, Math.max(h * (1 - s), h * (0.5 - s * fy)));
  return (
    <div style={{ width, borderRadius: 26, overflow: "hidden", background: "#fff", boxShadow: "0 50px 90px -40px rgba(20,26,46,.55), 0 0 0 1.5px rgba(20,26,46,.08)", ...style }}>
      <div style={{ height: 46, background: "#e9ecf4", display: "flex", alignItems: "center", gap: 10, padding: "0 20px", borderBottom: "1.5px solid #d9deea" }}>
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => <span key={c} style={{ width: 14, height: 14, borderRadius: 99, background: c }} />)}
        <div style={{ marginLeft: 18, flex: 1, maxWidth: 780, height: 28, borderRadius: 99, background: "#fff", display: "flex", alignItems: "center", padding: "0 16px", fontSize: 17, color: C.muted, fontFamily: MONO, whiteSpace: "nowrap", overflow: "hidden" }}>{label}</div>
      </div>
      <div style={{ width, height: h, overflow: "hidden", position: "relative", background: "#f4f5f9" }}>
        <div style={{ width, height: h, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${s})` }}>
          {children}
        </div>
      </div>
    </div>
  );
};

export const Callout = ({ at, children, x, y, color = C.navy, w, arrow = "left" }) => {
  const s = useSp(at, { damping: 13, stiffness: 150 });
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, opacity: Math.min(1, Math.max(0, s) * 1.6), transform: `translateY(${(1 - s) * 20}px) scale(${0.94 + 0.06 * s})`, zIndex: 5 }}>
      <div style={{ background: color, color: "#fff", borderRadius: 22, padding: "18px 26px", fontSize: 30, fontWeight: 700, lineHeight: 1.25, boxShadow: "0 24px 40px -18px rgba(20,26,46,.55)" }}>{children}</div>
    </div>
  );
};

/** Real footage, remapped to the narration: each segment plays footage from startFromS at `rate`
 *  starting at narration time `from` (seconds). */
export const VideoSegs = ({ src, segs, width }) => {
  const { fps } = useVideoConfig();
  const h = (width * 9) / 16;
  return (
    <>
      {segs.map((sg, i) => (
        <Sequence key={i} from={OV + Math.round(sg.from * fps)} durationInFrames={Math.max(1, Math.round(((sg.to ?? 120) - sg.from) * fps))} layout="none">
          <OffthreadVideo src={staticFile(src)} startFrom={Math.round(sg.startFromS * fps)} playbackRate={sg.rate ?? 1} muted style={{ width, height: h, position: "absolute", left: 0, top: 0 }} />
        </Sequence>
      ))}
    </>
  );
};

/** A real still frame taken from the footage, shown between narration times from..to. */
export const Still = ({ src, width, from = 0, to = 1e9, fade = 0.35 }) => {
  const t = useTime();
  const o = ease(t, from, from + fade) * (1 - ease(t, to - fade, to));
  return <Img src={staticFile(src)} style={{ position: "absolute", left: 0, top: 0, width, height: (width * 9) / 16, opacity: o }} />;
};
