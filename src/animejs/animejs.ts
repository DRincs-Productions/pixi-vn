import { canvas } from "@drincs/pixi-vn/canvas";
import type { CanvasBaseInterface } from "@drincs/pixi-vn/canvas";
import type { Filter, UPDATE_PRIORITY } from "@drincs/pixi-vn/pixi.js";
import { tickers } from "@drincs/pixi-vn/tickers";
import { createExportableElement } from "../utils/export-utility";
import { logger } from "../utils/log-utility";
import AnimejsTicker from "./components/AnimejsTicker";
import { ensureAnimejsDriver } from "./driver";
import {
    type AnimationOptions,
    type AnimationParameters,
    type CanvasTimelineStep,
    type Keyframes,
    type Segment,
    type SegmentWithOptions,
    type SequenceAnimation,
    type SequenceOptions,
    type SequenceStep,
    splitAnimationParameters,
} from "./interfaces/AnimationOptions";

type ElementRef = CanvasBaseInterface<any> | string;

const aliasOf = (element: ElementRef) => (typeof element === "string" ? element : element.label);

/** Makes sure the data can be saved (JSON-serializable), logging a clear error otherwise. */
function exportable<T>(value: T, name: string, fn: string): T {
    try {
        return createExportableElement(value);
    } catch (e) {
        logger.error(`${fn} ${name} cannot contain functions or classes`);
        throw e;
    }
}

let deprecationWarned = false;
function warnDeprecatedOptions() {
    if (!deprecationWarned) {
        deprecationWarned = true;
        logger.warn(
            "canvas.animate(elements, keyframes, options) is deprecated: put the options in the same object as the properties, canvas.animate(elements, { x: 100, duration: 1 }).",
        );
    }
}

let sequenceDeprecationWarned = false;
function warnDeprecatedSequence() {
    if (!sequenceDeprecationWarned) {
        sequenceDeprecationWarned = true;
        logger.warn(
            "canvas.animate(elements, [[keyframes, options], ...]) is deprecated: use canvas.timeline().add(elements, { x: 100, duration: 1 }, position).play().",
        );
    }
}

/**
 * The deprecated `(keyframes, options)` form does not support `id`: with it, a tool such as the Anime.js editor would
 * save the edited options in the keyframes, where they have no effect.
 */
function withoutId<T>(keyframes: Keyframes<T>, options: AnimationOptions) {
    const { id: keyframesId, ...otherKeyframes } = keyframes;
    const { id: optionsId, ...otherOptions } = options;
    if (keyframesId !== undefined || optionsId !== undefined) {
        logger.warn(
            "canvas.animate: `id` is ignored in the deprecated (elements, keyframes, options) form. Put the properties and the options in the same object to use it.",
        );
    }
    return { keyframes: otherKeyframes as Keyframes<T>, options: otherOptions };
}

function addTicker(
    aliases: string[],
    ticker: AnimejsTicker,
    completeOnContinue?: boolean,
): string | undefined {
    ensureAnimejsDriver();
    const id = tickers.add<any>(aliases, ticker);
    if (id && completeOnContinue) {
        tickers.completeOnStepEnd({ id });
    }
    return id;
}

/**
 * Pixi'VN animations built on [Anime.js](https://animejs.com). Unlike the raw `animate`/`createTimeline`
 * functions of this module, these are *tracked* by Pixi'VN: they are saved with the game state, restored on load,
 * paused with the canvas elements they animate, and they can remove elements or resume tickers when they end.
 *
 * Everything passed in must be plain data (no functions or class instances), so it can be saved.
 */
namespace animejs {
    /**
     * Animates properties of canvas elements, in the style of Anime.js: the properties to animate and the options
     * (times in seconds, ease, loop, Pixi'VN ticker options, ...) in the same object.
     * @param elements The canvas element(s), or their alias(es), to animate.
     * @param parameters The properties to animate and the options (see {@link AnimationParameters}).
     * @param priority The update priority of the ticker.
     * @returns The id of the ticker, or `undefined` if the ticker was not added.
     * @throws {PixiError} when `parameters` contain functions or class instances.
     * @example
     * animejs.animate("alien", { x: 300, alpha: [0, 1], duration: 1, ease: "outQuad" });
     */
    export function animate<T extends CanvasBaseInterface<any>>(
        elements: T | string | (T | string)[],
        parameters: AnimationParameters<T>,
        priority?: UPDATE_PRIORITY,
    ): string | undefined;
    /**
     * Animates a canvas element with a sequence of segments, played one after the other on a timeline (unless a
     * segment sets its own `position`). It is a shorthand for {@link sequence} where every step animates the same
     * element(s).
     * @deprecated Use `canvas.timeline(options).add(elements, { ...keyframes, ...timing }, position).play()`.
     * @param elements The canvas element(s), or their alias(es), to animate.
     * @param sequence The segments: `[keyframes]` or `[keyframes, { duration, ease, position, ... }]`.
     * @param options The options of the whole timeline (times are in seconds).
     * @param priority The update priority of the ticker.
     * @returns The id of the ticker, or `undefined` if the ticker was not added.
     * @throws {PixiError} when `sequence` or `options` contain functions or class instances.
     * @example
     * animejs.animate("alien", [
     *     [{ x: 300 }, { duration: 0.8 }],
     *     [{ alpha: 0 }, { duration: 0.4, position: "<<" }], // together with the previous segment
     * ]);
     */
    export function animate<T extends CanvasBaseInterface<any>>(
        elements: T | string | (T | string)[],
        sequence: (Segment<T> | SegmentWithOptions<T>)[],
        options?: SequenceOptions,
        priority?: UPDATE_PRIORITY,
    ): string | undefined;
    /**
     * Animates properties of canvas elements.
     * @deprecated Put the options in the same object as the properties:
     * `animate(elements, { ...keyframes, ...options }, priority)`. This form does not support `id`: it is ignored.
     * @param elements The canvas element(s), or their alias(es), to animate.
     * @param keyframes The properties to animate.
     * @param options The animation options (times are in seconds).
     * @param priority The update priority of the ticker.
     * @returns The id of the ticker, or `undefined` if the ticker was not added.
     * @throws {PixiError} when `keyframes` or `options` contain functions or class instances.
     */
    export function animate<T extends CanvasBaseInterface<any>>(
        elements: T | string | (T | string)[],
        keyframes: Keyframes<T>,
        options: Omit<AnimationOptions, "id"> | undefined,
        priority?: UPDATE_PRIORITY,
    ): string | undefined;
    export function animate<T extends CanvasBaseInterface<any>>(
        elements: T | string | (T | string)[],
        parameters: AnimationParameters<T> | (Segment<T> | SegmentWithOptions<T>)[],
        optionsOrPriority?: AnimationOptions | SequenceOptions | UPDATE_PRIORITY,
        priority?: UPDATE_PRIORITY,
    ): string | undefined {
        const aliases = (Array.isArray(elements) ? elements : [elements]).map(aliasOf);
        if (Array.isArray(parameters)) {
            warnDeprecatedSequence();
            const target = aliases.length === 1 ? aliases[0] : aliases;
            const steps = parameters.map(([segment, segmentOptions]): SequenceAnimation => {
                const { position, ...timing } = segmentOptions ?? {};
                return { target, keyframes: segment, options: timing, position };
            });
            return sequence(steps, optionsOrPriority as SequenceOptions, priority);
        }
        let keyframes: Keyframes<T>;
        let options: AnimationOptions;
        if (typeof optionsOrPriority === "object") {
            warnDeprecatedOptions();
            ({ keyframes, options } = withoutId(parameters, optionsOrPriority as AnimationOptions));
        } else {
            ({ keyframes, options } = splitAnimationParameters(parameters));
            priority = optionsOrPriority ?? priority;
        }
        keyframes = exportable(keyframes, "keyframes", "animejs.animate");
        options = exportable(options, "options", "animejs.animate");
        const ticker = new AnimejsTicker(
            { keyframes, options },
            { priority, canvasElementAliases: aliases },
        );
        return addTicker(aliases, ticker, options?.completeOnContinue);
    }

    /**
     * Animates canvas elements with a timeline: every step animates one or more elements, and is placed on the
     * timeline with its own options and position. Labels (`{ label: "name" }`) name points of the timeline.
     * @param sequence The steps of the timeline.
     * @param options The options of the whole timeline (times are in seconds).
     * @param priority The update priority of the ticker.
     * @returns The id of the ticker, or `undefined` if the ticker was not added.
     * @throws {PixiError} when `sequence` or `options` contain functions or class instances.
     * @example
     * animejs.sequence([
     *     { target: "alien", keyframes: { x: 300 }, options: { duration: 0.8 } },
     *     { target: "bird", keyframes: { alpha: 0 }, options: { duration: 0.4 }, position: "<<" }, // together with the previous step
     * ]);
     */
    export function sequence(
        sequence: SequenceStep[],
        options?: SequenceOptions,
        priority?: UPDATE_PRIORITY,
    ): string | undefined {
        sequence = exportable(sequence, "sequence", "animejs.sequence");
        options = exportable(options, "options", "animejs.sequence");
        const aliases = [
            ...new Set(
                sequence.flatMap((step) => {
                    const target = (step as SequenceAnimation).target;
                    return target === undefined ? [] : Array.isArray(target) ? target : [target];
                }),
            ),
        ];
        const ticker = new AnimejsTicker(
            { sequence, options },
            { priority, canvasElementAliases: aliases },
        );
        return addTicker(aliases, ticker, options?.completeOnContinue);
    }

    /**
     * Plays the steps built by `canvas.timeline(...)`: like {@link sequence}, but every animation step has its
     * properties and its timing in the same object.
     * @param steps The steps of the timeline.
     * @param options The options of the whole timeline (times are in seconds).
     * @param priority The update priority of the ticker.
     * @returns The id of the ticker, or `undefined` if the ticker was not added.
     * @throws {PixiError} when `steps` or `options` contain functions or class instances.
     */
    export function playTimeline(
        steps: CanvasTimelineStep[],
        options?: SequenceOptions,
        priority?: UPDATE_PRIORITY,
    ): string | undefined {
        return sequence(
            steps.map((step): SequenceStep => {
                if ("label" in step) return step;
                const { target, parameters, position } = step;
                const { keyframes, options } = splitAnimationParameters(parameters);
                return { target, keyframes, options, position };
            }),
            options,
            priority,
        );
    }

    /**
     * Animates either the properties of a `Filter`, or a plain number with no live target (`apply` receives it on
     * every frame; this is how the mask-based transitions work).
     * @param elements The alias(es) of the canvas element(s) the filter is attached to or associated with.
     * @param filter The filter to animate, or `undefined` to animate a plain number (then `keyframes` is for example
     * `{ value: [0, 1] }` and `apply` is required).
     * @param keyframes The properties of the filter (or the plain value) to animate.
     * @param options The animation options (times are in seconds).
     * @param priority The update priority of the ticker.
     * @param apply Called on every frame with the current value (when there is no `filter`).
     * @param cleanup Called once, when the animation completes, to detach/destroy the filter or tear down what `apply` drives.
     * @param valueRef A serializable description of what `apply`/`cleanup` drive, saved with the ticker so it can be rebuilt on restore.
     * @returns The id of the ticker, or `undefined` if the ticker was not added.
     */
    export function animateFilter(
        elements: string | string[],
        filter: Filter | undefined,
        keyframes: Record<string, any>,
        options?: AnimationOptions,
        priority?: UPDATE_PRIORITY,
        apply?: (value: number) => void,
        cleanup?: () => void,
        valueRef?: AnimejsTicker["args"]["valueRef"],
    ): string | undefined {
        keyframes = exportable(keyframes, "keyframes", "animejs.animateFilter");
        options = exportable(options, "options", "animejs.animateFilter");
        const aliases = Array.isArray(elements) ? elements : [elements];
        // Which live filter this ticker drives, as plain data, so a rebuilt ticker (save restore) can find it again.
        let filterRef: AnimejsTicker["args"]["filterRef"];
        if (filter) {
            const alias = aliases[0];
            const component = alias ? canvas.find(alias) : undefined;
            const filters = component?.filters
                ? Array.isArray(component.filters)
                    ? component.filters
                    : [component.filters]
                : [];
            const index = filters.indexOf(filter);
            if (index !== -1) {
                filterRef = { alias, index, detach: cleanup ? true : undefined };
            }
        }
        const ticker = new AnimejsTicker(
            { keyframes, options, filterRef, valueRef },
            { filter, apply, cleanup, priority, canvasElementAliases: aliases },
        );
        return addTicker(aliases, ticker, options?.completeOnContinue);
    }
}
export default animejs;
