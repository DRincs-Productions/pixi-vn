import type AnimationControls from "@canvas/interfaces/AnimationControls";
import type { CanvasBaseInterface } from "@canvas/interfaces/CanvasBaseInterface";
import type { TimelineSegment } from "@drincs/pixi-vn/animejs";
import type { TimelinePosition } from "animejs";

/**
 * Builds a timeline of animations on canvas elements, in the style of Anime.js `createTimeline()`, and plays it
 * with {@link play}. Everything is plain data so the timeline can be saved: there is no `call`, `sync` or callback.
 * @example
 * canvas
 *     .timeline({ loop: 1 })
 *     .add("liam", { x: 600, duration: 0.8 })
 *     .add("liam", { angle: 15, duration: 0.8 }, "<<")
 *     .label("hit")
 *     .add(["bird", "alien"], { alpha: 0, duration: 0.4 }, "hit+=0.2")
 *     .play();
 */
export default interface CanvasTimeline {
    /**
     * Adds an animation to the timeline.
     * @param elements The canvas element(s), or their alias(es), to animate.
     * @param parameters The properties to animate and the timing of this step (in seconds), in the same object.
     * @param position Where the step starts: a number (seconds from the start), `"+=0.5"`, `"-=0.5"`, `"<"` (end
     * of the previous step), `"<<"` (start of the previous step), a label, `"label+=0.2"`, ... By default the step
     * starts when the previous one ends.
     */
    add<T extends CanvasBaseInterface<any>>(
        elements: T | string | (T | string)[],
        parameters: TimelineSegment<T>,
        position?: TimelinePosition,
    ): this;
    /**
     * Names a point of the timeline, usable as `position` by the following steps.
     * @param name The name of the label.
     * @param position Where the label is (by default, the end of the previous step).
     */
    label(name: string, position?: TimelinePosition): this;
    /**
     * Starts the timeline.
     * @returns The controls of the timeline, or `undefined` if it was not started.
     */
    play(): AnimationControls | undefined;
}
