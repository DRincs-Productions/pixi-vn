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
 * else in Pixi'VN (the Anime.js engine is set to seconds).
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
 * The parameters of `canvas.animate`/`animejs.animate`, in the style of Anime.js: the properties to animate
 * and the options (timing in seconds, ease, Pixi'VN ticker options) in the same object. The keys of
 * {@link AnimationOptions} are options, every other key is a property to animate.
 * @example
 * { x: 600, alpha: [0, 1], duration: 1.2, ease: "inOutQuad", completeOnContinue: true }
 */
export type AnimationParameters<T = CanvasBaseInterface<any>> = Keyframes<T> & AnimationOptions;

/**
 * The parameters of one step of `canvas.timeline(...).add(...)`: the properties to animate and the timing of the
 * step (in seconds), in the same object. Only plain, JSON-serializable data: the Pixi'VN ticker options belong to the
 * whole timeline.
 * @example
 * { id: "Slide", x: 600, duration: 0.8, ease: "outQuad" }
 */
export type TimelineSegment<T = CanvasBaseInterface<any>> = Keyframes<T> & TimingOptions;

/** Every key of {@link AnimationOptions}: the type check makes sure a new option cannot be missed. */
const optionKeys = {
    id: true,
    muted: true,
    duration: true,
    delay: true,
    loopDelay: true,
    reversed: true,
    alternate: true,
    loop: true,
    autoplay: true,
    frameRate: true,
    playbackRate: true,
    priority: true,
    ease: true,
    spring: true,
    aliasToRemoveAfter: true,
    tickerAliasToResume: true,
    tickerIdToResume: true,
    completeOnContinue: true,
} satisfies Record<keyof AnimationOptions, true>;

/** Splits {@link AnimationParameters} into the properties to animate and the options. */
export function splitAnimationParameters<T>(parameters: AnimationParameters<T>): {
    keyframes: Keyframes<T>;
    options: AnimationOptions;
} {
    const keyframes: Record<string, unknown> = {};
    const options: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(parameters)) {
        (Object.hasOwn(optionKeys, key) ? options : keyframes)[key] = value;
    }
    return { keyframes: keyframes as Keyframes<T>, options: options as AnimationOptions };
}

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

/** A step built by `canvas.timeline(...)`: an animation (properties and timing in one object) or a label. */
export type CanvasTimelineStep =
    | { target: string | string[]; parameters: TimelineSegment; position?: TimelinePosition }
    | SequenceLabel;

/** The options of one segment of a sequence: its timing and where it starts on the timeline. */
export type SegmentOptions = TimingOptions & Pick<SequenceAnimation, "position">;

/**
 * A segment of the sequence form of `animejs.animate` (and `canvas.animate`): the properties to animate.
 * @deprecated The sequence form is deprecated: use `canvas.timeline(...).add(...)` and {@link TimelineSegment}.
 */
export type Segment<T = CanvasBaseInterface<any>> = [Keyframes<T>];

/**
 * A segment of the sequence form of `animejs.animate` (and `canvas.animate`), with its own timing and position.
 * @deprecated The sequence form is deprecated: use `canvas.timeline(...).add(...)` and {@link TimelineSegment}.
 */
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

/**
 * Converts the serializable timing options to Anime.js parameters: `spring` and a cubic Bézier `ease` array become
 * Anime.js eases. Times need no conversion: the engine works in seconds (see `engine.timeUnit` in the driver).
 */
export function toAnimeTiming(options: TimingOptions = {}): Record<string, unknown> {
    const { spring: springOptions, ease, loop, ...params } = options as TimingOptions & Record<string, unknown>;
    if (springOptions) {
        params.ease = spring(springOptions);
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
 * Converts the keyframes to Anime.js parameters: a cubic Bézier `ease` array inside a tween (for example
 * `{ alpha: [{ to: 1, ease: [0.7, 0.1, 0.5, 0.9] }] }`) becomes an Anime.js ease.
 */
export function toAnimeKeyframes(keyframes: Record<string, unknown> | undefined): Record<string, unknown> {
    const convert = (value: unknown): unknown => {
        if (Array.isArray(value)) {
            return value.map(convert);
        }
        if (value === null || typeof value !== "object") {
            return value;
        }
        return Object.fromEntries(
            Object.entries(value).map(([key, item]) => [
                key,
                key === "ease" ? toAnimeEase(item as TimingOptions["ease"]) : convert(item),
            ]),
        );
    };
    return convert(keyframes ?? {}) as Record<string, unknown>;
}
