import type { CanvasBaseInterface } from "@drincs/pixi-vn/canvas";
import type { CommonTickerProps } from "@drincs/pixi-vn/tickers";
import { spring } from "animejs";

/**
 * The Anime.js timing options Pixi'VN accepts. Unlike the full Anime.js parameters they are plain, JSON-serializable
 * data, so a running animation can be saved and restored. Times are in **milliseconds**.
 */
export interface AnimejsTimingOptions {
    /** Duration of one iteration, in milliseconds. */
    duration?: number;
    /** Delay before the animation starts, in milliseconds. */
    delay?: number;
    /** Number of repetitions (`loop: 2` plays 3 times in total). `true` (or a negative number) repeats forever. */
    loop?: number | boolean;
    /** Delay between iterations, in milliseconds. */
    loopDelay?: number;
    /** Reverses the direction at every iteration. */
    alternate?: boolean;
    /** Plays the animation backwards. */
    reversed?: boolean;
    /** Playback speed multiplier. */
    playbackRate?: number;
    /** If `false`, the animation is created paused and starts only when it is played. @default true */
    autoplay?: boolean;
    /** The name of an Anime.js ease (`"outQuad"`, `"inOutSine"`, `"cubicBezier(.7,.1,.5,.9)"`, ...). */
    ease?: string;
    /** Uses an Anime.js spring as ease (overrides {@link ease}). The animation lasts as long as the spring takes to settle. */
    spring?: {
        bounce?: number;
        duration?: number;
        mass?: number;
        stiffness?: number;
        damping?: number;
        velocity?: number;
    };
    /** Anime.js engine priority: animations with a lower value are updated first. */
    priority?: number;
}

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
    position?: number | string;
}

/** A named point of the timeline of a sequence, usable as `position` of the following steps. */
export interface AnimejsSequenceLabel {
    label: string;
    position?: number | string;
}

export type AnimejsSequenceStep = AnimejsSequenceAnimation | AnimejsSequenceLabel;

/** Options of a sequence: the timing of the whole timeline and the common options of the tickers. */
export type AnimejsSequenceOptions = Omit<AnimejsTimingOptions, "ease" | "spring" | "priority"> &
    PixiVNTickerOptions & { priority?: number };

/** Splits the options into the Pixi'VN ones and the parameters to give to Anime.js. */
export function splitOptions(options: (AnimejsTimingOptions & PixiVNTickerOptions) | undefined): {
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
