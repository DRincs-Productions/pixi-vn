import type { TimedKeyframe } from "../../src/canvas/functions/keyframe-utility";

/**
 * The inverse of `timedKeyframes`: the values of the keyframes and the normalized offset (`0`-`1`) each one is
 * reached at, so tests can check the shape of an animation without depending on its total duration.
 */
export function splitTimedKeyframes(keyframes: TimedKeyframe[]): { values: number[]; times: number[] } {
    const total = keyframes.reduce((sum, keyframe) => sum + keyframe.duration, 0);
    const values: number[] = [];
    const times: number[] = [];
    let elapsed = 0;
    for (const keyframe of keyframes) {
        if (keyframe.from !== undefined) {
            values.push(keyframe.from);
            times.push(elapsed / total);
        }
        elapsed += keyframe.duration;
        values.push(keyframe.to);
        times.push(total > 0 ? elapsed / total : 1);
    }
    return { values, times };
}
