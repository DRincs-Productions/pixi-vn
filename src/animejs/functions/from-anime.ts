import type { TimelinePosition, TimerOptions } from "animejs";
import type {
    AnimationOptions,
    Keyframes,
    SequenceOptions,
    SequenceStep,
} from "@animejs/interfaces/AnimationOptions";

const timerKeys = {
    muted: true,
    id: true,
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
} satisfies Record<keyof TimerOptions, true>;

/** An Anime.js timeline animation or label, with its position as written in the Anime.js source. */
export type AnimeSequenceStep =
    | {
          target: string | string[];
          parameters: Readonly<Record<string, unknown>>;
          position?: TimelinePosition;
      }
    | { label: string; position?: TimelinePosition };

function convertValue(value: unknown, path: string, ancestors = new Set<object>()): unknown {
    if (
        value === undefined ||
        value === null ||
        typeof value === "boolean" ||
        typeof value === "string"
    ) {
        return value;
    }
    if (typeof value === "number" && Number.isFinite(value)) {
        return value;
    }
    if (typeof value !== "object" || ancestors.has(value)) {
        throw new TypeError(`Expected plain animation data at ${path}`);
    }
    ancestors.add(value);
    if (Array.isArray(value)) {
        const result = Array.from(value, (item, index) =>
            convertValue(item, `${path}[${index}]`, ancestors),
        );
        ancestors.delete(value);
        return result;
    }
    if (![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
        throw new TypeError(`Expected a plain object at ${path}`);
    }
    const result = Object.fromEntries(
        Object.entries(value).map(([key, item]) => [
            key,
            convertValue(item, `${path}.${key}`, ancestors),
        ]),
    );
    ancestors.delete(value);
    return result;
}

/**
 * Splits flat, declarative Anime.js parameters into keyframes and options for `canvas.animate`. Times are kept as
 * they are: the engine works in seconds, in Anime.js code as in Pixi'VN.
 * @throws {TypeError} when a value is not plain, JSON-serializable data (a function, a class instance, a cycle).
 */
export function fromAnimeAnimation(parameters: Readonly<Record<string, unknown>>): {
    keyframes: Keyframes;
    options: AnimationOptions;
} {
    const keyframes: [string, unknown][] = [];
    const options: [string, unknown][] = [];
    for (const [key, value] of Object.entries(parameters)) {
        if (key === "id") {
            continue;
        }
        if (key === "autoplay" && value !== undefined && typeof value !== "boolean") {
            throw new TypeError("Expected a boolean at autoplay");
        }
        const destination =
            Object.hasOwn(timerKeys, key) || key === "ease" || key === "spring"
                ? options
                : keyframes;
        destination.push([key, convertValue(value, key)]);
    }
    return { keyframes: Object.fromEntries(keyframes), options: Object.fromEntries(options) };
}

/** Converts declarative Anime.js timeline steps and playback settings for `animejs.sequence`; positions are kept. */
export function fromAnimeSequence(
    steps: readonly AnimeSequenceStep[],
    parameters: Readonly<Record<string, unknown>> = {},
): { steps: SequenceStep[]; options: SequenceOptions } {
    for (const key of Object.keys(parameters)) {
        if (!Object.hasOwn(timerKeys, key)) {
            throw new TypeError(`Unsupported Anime.js timeline option: ${key}`);
        }
    }
    const { options } = fromAnimeAnimation(parameters);
    return {
        steps: steps.map((step) => {
            const { position } = step;
            if (
                position !== undefined &&
                typeof position !== "string" &&
                (typeof position !== "number" || !Number.isFinite(position))
            ) {
                throw new TypeError("Expected a timeline position in seconds or a position string");
            }
            const placement = position === undefined ? {} : { position };
            if ("label" in step) {
                return { label: step.label, ...placement };
            }
            return {
                target: typeof step.target === "string" ? step.target : [...step.target],
                ...fromAnimeAnimation(step.parameters),
                ...placement,
            };
        }),
        options,
    };
}
