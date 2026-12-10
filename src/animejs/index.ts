import { RegisteredTickers } from "@drincs/pixi-vn/tickers";
import AnimejsTicker from "./components/AnimejsTicker";

export { default as animejs } from "./animejs";
export {
    getAnimejsDriver,
    setAnimejsDriver,
    trackAnimation,
} from "./driver";
export type { DriverConfig, DriverMode } from "./driver";
export { fromAnimeAnimation, fromAnimeSequence, type AnimeSequenceStep } from "./functions/from-anime";
export type {
    AnimationOptions,
    AnimationParameters,
    Keyframes,
    Segment,
    SegmentOptions,
    SegmentWithOptions,
    SequenceAnimation,
    SequenceLabel,
    SequenceOptions,
    SequenceStep,
    TimingOptions,
} from "./interfaces/AnimationOptions";
export { animate, createTimeline, timeline } from "./utils";
export type { TimelineStep } from "./types/TimelineStep";

RegisteredTickers.add(AnimejsTicker, "animejs");
