import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import durations from "../public/audio/durations.json";
import { FPS } from "./theme.js";
import { OV } from "./ui.jsx";
import { S1Problem, S2Solution, S3Pay } from "./scenes1.jsx";
import { S4Live, S5Evidence, S6Replay } from "./scenes2.jsx";
import { S7Followup, S8Help, S9Try } from "./scenes3.jsx";

export const SCENES = [
  { id: "s1_problem", Comp: S1Problem },
  { id: "s2_solution", Comp: S2Solution },
  { id: "s3_pay", Comp: S3Pay },
  { id: "s4_live", Comp: S4Live },
  { id: "s5_evidence", Comp: S5Evidence },
  { id: "s6_replay", Comp: S6Replay },
  { id: "s7_followup", Comp: S7Followup },
  { id: "s8_help", Comp: S8Help },
  { id: "s9_try", Comp: S9Try },
];

const PAD_S = 0.6; // breathing room after each scene's narration
export const sceneFrames = SCENES.map((s) => OV + Math.ceil((durations[s.id] + PAD_S) * FPS));
export const totalFrames = sceneFrames.reduce((a, b) => a + b, 0) - (SCENES.length - 1) * OV;
const starts = SCENES.reduce((acc, _, i) => { acc.push(i === 0 ? 0 : acc[i - 1] + sceneFrames[i - 1] - OV); return acc; }, []);

export const AlphaDemo = () => {
  const children = [];
  SCENES.forEach(({ id, Comp }, i) => {
    children.push(
      <TransitionSeries.Sequence key={id} durationInFrames={sceneFrames[i]}>
        <Comp />
      </TransitionSeries.Sequence>,
    );
    if (i < SCENES.length - 1) {
      children.push(<TransitionSeries.Transition key={`t${i}`} presentation={fade()} timing={linearTiming({ durationInFrames: OV })} />);
    }
  });
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <TransitionSeries>{children}</TransitionSeries>
      {SCENES.map(({ id }, i) => (
        <Sequence key={`a-${id}`} from={starts[i] + OV} durationInFrames={Math.ceil(durations[id] * FPS) + 2}>
          <Audio src={staticFile(`audio/${id}.wav`)} volume={1.25} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
