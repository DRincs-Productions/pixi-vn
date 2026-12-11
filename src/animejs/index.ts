import { RegisteredTickers } from "@drincs/pixi-vn/tickers";
import AnimejsTicker from "./components/AnimejsTicker";

export { default as animejs } from "./animejs";
export {
    getAnimejsDriver,
    setAnimejsDriver,
    trackAnimation,
} from "./driver";
export type { DriverConfig, DriverMode } from "./driver";
export type {
    AnimationOptions,
    AnimationParameters,
    CanvasTimelineStep,
    Keyframes,
    Segment,
    SegmentOptions,
    SegmentWithOptions,
    SequenceAnimation,
    SequenceLabel,
    SequenceOptions,
    SequenceStep,
    TimelineSegment,
    TimingOptions,
} from "./interfaces/AnimationOptions";
export { animate, createTimeline, timeline } from "./utils";
export type { TimelineStep } from "./types/TimelineStep";

RegisteredTickers.add(AnimejsTicker, "animejs");
