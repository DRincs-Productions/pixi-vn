import { RegisteredTickers } from "@drincs/pixi-vn/tickers";
import AnimejsTicker from "./components/AnimejsTicker";

export { default as animejs } from "./animejs";
export {
    getAnimejsDriver,
    setAnimejsDriver,
    trackAnimation,
} from "./driver";
export type { AnimejsDriverConfig, AnimejsDriverMode } from "./driver";
export type {
    AnimejsAnimationOptions,
    AnimejsKeyframes,
    AnimejsSequenceAnimation,
    AnimejsSequenceLabel,
    AnimejsSequenceOptions,
    AnimejsSequenceStep,
    AnimejsTimingOptions,
} from "./interfaces/AnimejsOptions";
export { animate, createTimeline, timeline } from "./utils";
export type { TimelineStep } from "./types/TimelineStep";

RegisteredTickers.add(AnimejsTicker, "animejs");
