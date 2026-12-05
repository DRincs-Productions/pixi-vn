import type { CanvasBaseInterface } from "@drincs/pixi-vn/canvas";
import type { CommonTickerProps } from "@drincs/pixi-vn/tickers";
import { logger } from "@utils/log-utility";
import {
    cubicBezier,
    eases,
    spring,
    type EaseStringParamNames,
    type SpringParams,
    type TimelinePosition,
    type TimerOptions,
} from "animejs";

/**
 * The [Anime.js timer options](https://animejs.com/documentation/timer/timer-playback-settings) Pixi'VN accepts
 * (`loop`, `loopDelay`, `alternate`, `reversed`, `playbackRate`, `priority`, ...), restricted to plain,
 * JSON-serializable data so a running animation can be saved and restored. Times are in **seconds**, like everywhere
 * else in Pixi'VN (Pixi'VN converts them to the milliseconds of Anime.js).
 */
export type TimingOptions = Omit<TimerOptions, "duration" | "delay" | "autoplay" | "loopDelay"> & {
    /** Duration of one iteration, in seconds. */
    duration?: number;
    /** Delay before the animation starts, in seconds. */
    delay?: number;
    /** Pause between two iterations of a loop, in seconds. */
    loopDelay?: number;
    /** If `false`, the animation is created paused and starts only when it is played. @default true */
    autoplay?: boolean;
    /**
     * The name of an [Anime.js ease](https://animejs.com/documentation/easings) (`"linear"`, `"outQuad"`,
     * `"inOutSine"`, `"out(3)"`, `"outBack(2)"`, ...), or the four control points of a cubic Bézier curve
     * (`[0.7, 0.1, 0.5, 0.9]`). An unknown name is treated as `"linear"` by Anime.js.
     */
    ease?: EaseStringParamNames | (string & {}) | [number, number, number, number];
    /**
     * Uses an Anime.js spring as ease (overrides {@link ease}). The animation lasts as long as the spring takes to
     * settle. Its `duration` (the perceived duration) is in seconds too.
     */
    spring?: SpringParams;
};

type PixiVNTickerOptions = Omit<CommonTickerProps, "startOnlyIfHaveTexture">;

/** Options of a single Anime.js animation on one or more canvas elements. */
export type AnimationOptions = TimingOptions & PixiVNTickerOptions;

/**
 * The properties to animate. The value of each property is either the target value or an array of keyframes
 * (`[from, to]`, `[0, 100, 0]`, or tweens with their own timing in seconds: `[{ to: 100, duration: 0.5 }, ...]`) as
 * accepted by Anime.js. Besides the
 * properties of the canvas element, `pivotX`, `pivotY`, `scaleX` and `scaleY` can be used.
 */
export type Keyframes<T = CanvasBaseInterface<any>> = {
    [K in keyof T]?: unknown;
} & Record<string, unknown>;

/**
 * A step of a sequence: the animation of one or more canvas elements, placed on the timeline.
 */
export interface SequenceAnimation {
    /** The alias(es) of the canvas element(s) to animate. */
    target: string | string[];
    keyframes: Keyframes;
    options?: TimingOptions;
    /**
     * Where the step starts on the timeline: a number (seconds from the start), `"+=0.5"`, `"-=0.5"`, a label,
     * `"<<"` (start of the previous step), `"<"` (end of the previous step), ... By default the step starts when the previous one ends.
     */
    position?: TimelinePosition;
}

/** A named point of the timeline of a sequence, usable as `position` of the following steps. */
export interface SequenceLabel {
    label: string;
    position?: TimelinePosition;
}

export type SequenceStep = SequenceAnimation | SequenceLabel;

/** The options of one segment of a sequence: its timing and where it starts on the timeline. */
export type SegmentOptions = TimingOptions & Pick<SequenceAnimation, "position">;

/** A segment of the sequence form of `animejs.animate` (and `canvas.animate`): the properties to animate. */
export type Segment<T = CanvasBaseInterface<any>> = [Keyframes<T>];

/** A segment of the sequence form of `animejs.animate` (and `canvas.animate`), with its own timing and position. */
export type SegmentWithOptions<T = CanvasBaseInterface<any>> = [
    Keyframes<T>,
    SegmentOptions,
];

/** Options of a sequence: the timing of the whole timeline (a timeline has no ease of its own) and the common options of the tickers. */
export type SequenceOptions = Omit<TimingOptions, "ease" | "spring"> & PixiVNTickerOptions;

/** Splits the options into the Pixi'VN ones and the parameters to give to Anime.js. */
export function splitOptions(options: AnimationOptions | undefined): {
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

/** Pixi'VN times are in seconds, Anime.js times in milliseconds. */
export function toMs<V>(value: V): V {
    return (typeof value === "number" ? value * 1000 : value) as V;
}

/** The time parameters that Pixi'VN takes in seconds and Anime.js in milliseconds. */
export const timeKeys = new Set(["duration", "delay", "loopDelay"]);

function toAnimeEase(ease: TimingOptions["ease"]): unknown {
    if (Array.isArray(ease)) {
        return cubicBezier(...ease);
    }
    if (typeof ease === "string" && !Object.hasOwn(eases, ease.split("(")[0])) {
        logger.warn(
            `Unknown Anime.js ease "${ease}": the animation is linear. See https://animejs.com/documentation/easings (motion names such as "easeInOut" changed in v1.10.0, e.g. "inOut").`,
        );
    }
    return ease;
}

/** Converts the serializable timing options (times in seconds) to Anime.js parameters (times in milliseconds). */
export function toAnimeTiming(options: TimingOptions = {}): Record<string, unknown> {
    const { spring: springOptions, ease, loop, ...rest } = options;
    const params: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(rest)) {
        params[key] = timeKeys.has(key) ? toMs(value) : value;
    }
    if (springOptions) {
        params.ease = spring({ ...springOptions, duration: toMs(springOptions.duration) });
    } else if (ease !== undefined) {
        params.ease = toAnimeEase(ease);
    }
    // A JSON round trip turns `Infinity` into `null`.
    if (loop !== undefined) {
        params.loop = loop === null ? true : loop;
    }
    return params;
}

/**
 * Converts the keyframes to Anime.js parameters: the times of the tweens they contain (for example
 * `{ alpha: [{ to: 1, duration: 0.2 }, { to: 0, duration: 0.8 }] }`) go from seconds to milliseconds, and a cubic
 * Bézier `ease` array becomes an Anime.js ease.
 */
export function toAnimeKeyframes(keyframes: Record<string, unknown> | undefined): Record<string, unknown> {
    const convert = (value: unknown): unknown => {
        if (Array.isArray(value)) {
            return value.map(convert);
        }
        if (value === null || typeof value !== "object") {
            return value;
        }
        const result: Record<string, unknown> = {};
        for (const [key, item] of Object.entries(value)) {
            if (timeKeys.has(key)) {
                result[key] = toMs(item);
            } else if (key === "ease") {
                result[key] = toAnimeEase(item as TimingOptions["ease"]);
            } else {
                result[key] = convert(item);
            }
        }
        return result;
    };
    return convert(keyframes ?? {}) as Record<string, unknown>;
}

/**
 * Converts a time position (in seconds) to the Anime.js one (in milliseconds): `1.5` → `1500`, `"+=0.5"` → `"+=500"`,
 * `"<<-=0.2"` → `"<<-=200"`. Labels, `"<"`, `"<<"` and multipliers (`"*=0.5"`) are kept.
 */
export function toAnimePosition(position: TimelinePosition | undefined): TimelinePosition | undefined {
    return scaleTimelinePosition(position, 1000);
}

export function scaleTimelinePosition(
    position: TimelinePosition | undefined,
    factor: number,
): TimelinePosition | undefined {
    if (typeof position === "number") {
        return position * factor;
    }
    if (typeof position === "string") {
        if (position.trim() && Number.isFinite(Number(position))) {
            return Number(position) * factor;
        }
        return position.replace(
            /([+-]=)([+-]?\d*\.?\d+(?:e[+-]?\d+)?)$/i,
            (_, operator: string, value: string) => `${operator}${Number(value) * factor}`,
        );
    }
    return position;
}
