import { RegisteredTickers } from "@drincs/pixi-vn/tickers";
import MotionFilterTicker from "./components/MotionFilterTicker";
import MotionSequenceTicker from "./components/MotionSequenceTicker";
import MotionTicker from "./components/MotionTicker";

export type {
    default as AnimationOptions,
    AnimationOptionsCommon,
    AnimationSequenceOptions,
    At,
    KeyframesType,
    ObjectSegment,
    ObjectSegmentWithTransition,
    SequenceOptions,
} from "./interfaces/AnimationOptions";
export { default as motion } from "./motion";
export { animate, motionDriver, timeline } from "./utils";
export type { SegmentOptions } from "./utils";
export type { AnimationOptions as MotionAnimationOptions } from "motion";

RegisteredTickers.add(MotionTicker, "motion");
RegisteredTickers.add(MotionSequenceTicker, "motion-sequence");
RegisteredTickers.add(MotionFilterTicker, "motion-filter");
