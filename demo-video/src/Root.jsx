import React from "react";
import { Composition } from "remotion";
import { AlphaDemo, totalFrames } from "./AlphaDemo.jsx";
import { FPS, H, W } from "./theme.js";

export const Root = () => <Composition id="AlphaDemo" component={AlphaDemo} durationInFrames={totalFrames} fps={FPS} width={W} height={H} />;
