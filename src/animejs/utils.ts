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

/**
 * Animates targets with [Anime.js `animate`](https://animejs.com/documentation/animation), driven by the engine
 * driver of Pixi'VN (see `setAnimejsDriver`).
 *
 * Pixi'VN will **not** save this animation: it is meant for animating PixiJS components used for UI. Use
 * `animejs.animate` for animations that belong to the game state. The animation is returned as Anime.js creates it,
 * with all its controls and callbacks.
 * @param targets The object(s) to animate: PixiJS components, plain objects, ...
 * @param parameters The Anime.js animation parameters (times in milliseconds).
 */
export function animate(targets: TargetsParam, parameters: AnimationParams): JSAnimation {
    return trackAnimation(animeAnimate(targets, parameters), parameters.autoplay !== false);
}

/**
 * Creates an [Anime.js timeline](https://animejs.com/documentation/timeline) driven by the engine driver of Pixi'VN
 * (see `setAnimejsDriver`). Unlike the sequences of `animejs.sequence`, it can contain callbacks (`call`), and it is
 * **not** saved by Pixi'VN.
 * @param parameters The Anime.js timeline parameters (times in milliseconds).
 */
export function createTimeline(parameters?: TimelineParams): Timeline {
    return trackAnimation(animeCreateTimeline(parameters), parameters?.autoplay !== false);
}
