// Renders stills at chosen (scene, narration-second) points so each scene can be reviewed before a full render.
// Usage: node scripts/qa.mjs s1:3,9.5 s4:7,12 ...   (omit args for the default set)
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const OUT = join(ROOT, "out", "qa");
mkdirSync(OUT, { recursive: true });
const FPS = 30, OV = 10, PAD = 0.6;
const durations = JSON.parse(readFileSync(join(ROOT, "public", "audio", "durations.json"), "utf8"));
const ids = Object.keys(durations);
const frames = ids.map((id) => OV + Math.ceil((durations[id] + PAD) * FPS));
const starts = ids.map((_, i) => ids.slice(0, i).reduce((a, _, j) => a + frames[j] - OV, 0));

const DEFAULT = "s1:3,9.5,11.5,17.5,19.8 s2:1.5,6,9.5,13.5,15.8 s3:2,7.5,11,16,22.5,28 s4:3,7,12,17,22,27.5 s5:2,4.5,9,16,19.5 s6:5,7,10 s7:3,8,11,15,18.5 s8:4,8,10,11.5 s9:3,7,12,19";
const spec = (process.argv.slice(2).join(" ") || DEFAULT).split(/\s+/).filter(Boolean);
const jobs = [];
for (const s of spec) {
  const [sc, ts] = s.split(":"); const i = Number(sc.slice(1)) - 1;
  for (const t of ts.split(",")) jobs.push({ i, t: Number(t), frame: Math.round(starts[i] + OV + Number(t) * FPS) });
}

const serveUrl = await bundle({ entryPoint: join(ROOT, "src", "index.jsx"), publicDir: join(ROOT, "public") });
const comp = await selectComposition({ serveUrl, id: "AlphaDemo" });
for (const j of jobs) {
  const file = join(OUT, `s${j.i + 1}_${String(j.t).replace(".", "p")}.png`);
  await renderStill({ composition: comp, serveUrl, output: file, frame: j.frame, imageFormat: "png" });
  process.stdout.write(`s${j.i + 1}@${j.t}s `);
}
console.log("\ndone ->", OUT);
