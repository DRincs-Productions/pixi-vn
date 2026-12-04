import type { CanvasBaseInterface } from "@drincs/pixi-vn/canvas";
import type { CommonTickerProps } from "@drincs/pixi-vn/tickers";
import {
    spring,
    type EaseStringParamNames,
    type SpringParams,
    type TimelinePosition,
    type TimerOptions,
} from "animejs";

/**
 * The [Anime.js timer options](https://animejs.com/documentation/timer/timer-playback-settings) Pixi'VN accepts
 * (`loop`, `loopDelay`, `alternate`, `reversed`, `playbackRate`, `priority`, ...), restricted to plain,
 * JSON-serializable data so a running animation can be saved and restored. Times are in **milliseconds**.
 */
export type AnimejsTimingOptions = Omit<TimerOptions, "duration" | "delay" | "autoplay"> & {
    /** Duration of one iteration, in milliseconds. */
    duration?: number;
    /** Delay before the animation starts, in milliseconds. */
    delay?: number;
    /** If `false`, the animation is created paused and starts only when it is played. @default true */
    autoplay?: boolean;
    /** The name of an Anime.js ease (`"outQuad"`, `"inOutSine"`, `"cubicBezier(.7,.1,.5,.9)"`, ...). */
    ease?: EaseStringParamNames | (string & {});
    /** Uses an Anime.js spring as ease (overrides {@link ease}). The animation lasts as long as the spring takes to settle. */
    spring?: SpringParams;
};

type PixiVNTickerOptions = Omit<CommonTickerProps, "startOnlyIfHaveTexture">;

/** Options of a single Anime.js animation on one or more canvas elements. */
export type AnimejsAnimationOptions = AnimejsTimingOptions & PixiVNTickerOptions;

/**
 * The properties to animate. The value of each property is either the target value or an array of keyframes
 * (`[from, to]`, `[0, 100, 0]`, or `[{ to: 100, duration: 500 }, ...]`) as accepted by Anime.js. Besides the
 * properties of the canvas element, `pivotX`, `pivotY`, `scaleX` and `scaleY` can be used.
 */
export type AnimejsKeyframes<T = CanvasBaseInterface<any>> = {
    [K in keyof T]?: unknown;
} & Record<string, unknown>;

/**
 * A step of a sequence: the animation of one or more canvas elements, placed on the timeline.
 */
export interface AnimejsSequenceAnimation {
    /** The alias(es) of the canvas element(s) to animate. */
    target: string | string[];
    keyframes: AnimejsKeyframes;
    options?: AnimejsTimingOptions;
    /**
     * Where the step starts on the timeline: a number (milliseconds from the start), `"+=500"`, `"-=500"`, a label,
     * `"<<"` (start of the previous step), `"<"` (end of the previous step), ... By default the step starts when the previous one ends.
     */
    position?: TimelinePosition;
}

/** A named point of the timeline of a sequence, usable as `position` of the following steps. */
export interface AnimejsSequenceLabel {
    label: string;
    position?: TimelinePosition;
}

export type AnimejsSequenceStep = AnimejsSequenceAnimation | AnimejsSequenceLabel;

/** Options of a sequence: the timing of the whole timeline (a timeline has no ease of its own) and the common options of the tickers. */
export type AnimejsSequenceOptions = Omit<AnimejsTimingOptions, "ease" | "spring"> & PixiVNTickerOptions;

/** Splits the options into the Pixi'VN ones and the parameters to give to Anime.js. */
export function splitOptions(options: AnimejsAnimationOptions | undefined): {
    anime: Record<string, unknown>;
    ticker: PixiVNTickerOptions;
} {
    const {
        aliasToRemoveAfter,
        tickerAliasToResume,
        tickerIdToResume,
        completeOnContinue,
        ...timing
    } = options || {};
    return {
        anime: toAnimeTiming(timing),
        ticker: { aliasToRemoveAfter, tickerAliasToResume, tickerIdToResume, completeOnContinue },
    };
}

/** Converts the serializable timing options to Anime.js parameters. */
export function toAnimeTiming(options: AnimejsTimingOptions = {}): Record<string, unknown> {
    const { spring: springOptions, ease, loop, ...rest } = options;
    const params: Record<string, unknown> = { ...rest };
    if (springOptions) {
        params.ease = spring(springOptions);
    } else if (ease !== undefined) {
        params.ease = ease;
    }
    // A JSON round trip turns `Infinity` into `null`.
    if (loop !== undefined) {
        params.loop = loop === null ? true : loop;
    }
    return params;
}
