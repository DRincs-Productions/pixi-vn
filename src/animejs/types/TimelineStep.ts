import type {
    AnimationParams,
    Callback,
    TargetsParam,
    Timeline,
    TimelineAnimationPosition,
    TimelineCallParams,
    TimelinePosition,
    TimelineSyncParams,
    TimelineSyncTarget,
    TimerParams,
} from "animejs";

/**
 * One step of `timeline`. The key that tells the steps apart is the one naming the timeline method that receives it:
 * - `{ targets, parameters }`: an animation (`timeline.add(targets, parameters, position)`);
 * - `{ timer }`: a timer (`timeline.add(timer, position)`);
 * - `{ call }`: a callback (`timeline.call(call, position)`);
 * - `{ label }`: a named position, usable as `position` by the next steps (`timeline.label(label, position)`);
 * - `{ sync }`: an existing animation, timer or timeline played inside this one (`timeline.sync(sync, position)`).
 *
 * `position` follows the [Anime.js time position](https://animejs.com/documentation/timeline/time-position) syntax:
 * a number (milliseconds from the start), `"+=500"`, `"-=500"`, `"<"` (end of the previous step), `"<<"` (start of
 * the previous step), a label, ... By default a step starts when the previous one ends.
 */
export type TimelineStep =
    | { targets: TargetsParam; parameters: AnimationParams; position?: TimelineAnimationPosition }
    | { timer: TimerParams; position?: TimelinePosition }
    | { call: Callback<Timeline, void> | TimelineCallParams<Timeline>; position?: TimelinePosition }
    | { label: string; position?: TimelinePosition }
    | { sync: TimelineSyncTarget | TimelineSyncTarget[] | TimelineSyncParams; position?: TimelinePosition };
