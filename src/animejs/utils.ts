import { PixiError } from "@drincs/pixi-vn/core";
import {
    animate as animeAnimate,
    createTimeline as animeCreateTimeline,
    type AnimationParams,
    type JSAnimation,
    type TargetsParam,
    type Timeline,
    type TimelineParams,
} from "animejs";
import { trackAnimation } from "./driver";
import type { TimelineStep } from "./types/TimelineStep";

/**
 * Animates targets with [Anime.js `animate`](https://animejs.com/documentation/animation), driven by the engine
 * driver of Pixi'VN (see `setAnimejsDriver`).
 *
 * Pixi'VN will **not** save this animation: it is meant for animating PixiJS components used for UI. Use
 * `animejs.animate` for animations that belong to the game state. The animation is returned as Anime.js creates it,
 * with all its controls and callbacks.
 * @param targets The object(s) to animate: PixiJS components, plain objects, ...
 * @param parameters The Anime.js animation parameters (times in milliseconds, as in Anime.js: unlike the tracked Pixi'VN animations, which take seconds).
 */
export function animate(targets: TargetsParam, parameters: AnimationParams): JSAnimation {
    return trackAnimation(animeAnimate(targets, parameters), parameters.autoplay !== false);
}

/**
 * Creates an [Anime.js timeline](https://animejs.com/documentation/timeline) driven by the engine driver of Pixi'VN
 * (see `setAnimejsDriver`). Unlike the sequences of `animejs.sequence`, it can contain callbacks (`call`), and it is
 * **not** saved by Pixi'VN.
 * @param parameters The Anime.js timeline parameters (times in milliseconds, as in Anime.js: unlike the tracked Pixi'VN animations, which take seconds).
 */
export function createTimeline(parameters?: TimelineParams): Timeline {
    return trackAnimation(animeCreateTimeline(parameters), parameters?.autoplay !== false);
}

/**
 * Builds an Anime.js timeline from a list of steps, in order: a declarative alternative to chaining `add`, `call`,
 * `label` and `sync` on `createTimeline`. Like `createTimeline`, it is driven by the engine driver of Pixi'VN and it is
 * **not** saved (steps can contain functions): use `animejs.sequence` for timelines that belong to the game state.
 * @param steps The steps of the timeline (see `TimelineStep`).
 * @param options The Anime.js timeline parameters (times in milliseconds, as in Anime.js: unlike the tracked Pixi'VN animations, which take seconds).
 * @throws {PixiError} when a step has none of the keys `targets`, `timer`, `call`, `label` or `sync`.
 * @example
 * timeline([
 *     { targets: sprite, parameters: { x: 300, duration: 800 } },
 *     { label: "fade" },
 *     { targets: text, parameters: { alpha: 0, duration: 400 }, position: "fade" },
 *     { call: () => console.log("done") },
 * ], { loop: 2 });
 */
export function timeline(steps: TimelineStep[], options?: TimelineParams): Timeline {
    const result = createTimeline(options);
    steps.forEach((step, index) => {
        if ("targets" in step) {
            result.add(step.targets, step.parameters, step.position);
        } else if ("timer" in step) {
            result.add(step.timer, step.position);
        } else if ("call" in step) {
            result.call(step.call, step.position);
        } else if ("label" in step) {
            result.label(step.label, step.position);
        } else if ("sync" in step) {
            result.sync(step.sync, step.position);
        } else {
            result.revert();
            throw new PixiError(
                "invalid_usage",
                `timeline: step ${index} must have one of the keys targets, timer, call, label or sync`,
            );
        }
    });
    return result;
}
