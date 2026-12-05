/**
 * One Anime.js tween of a property keyframe array: the value to reach and how long it takes, in seconds. Only
 * the first tween has a `from`: the value at the very start of the animation.
 */
export type TimedKeyframe = { from?: number; to: number; duration: number };

/**
 * Places the values of each property at normalized offsets of `duration` (`times`, from `0` to `1`, one per value):
 * every value becomes an Anime.js tween that lasts from the previous offset to its own, so the values are reached at
 * those points instead of being spread evenly. A repeated offset is a hard cut. The result is plain data, so the
 * animation can still be saved.
 * @param keyframes The values of each property, all with the same length as `times`.
 * @param times The offset of each value, from `0` (the start) to `1` (the end).
 * @param duration The total duration, in seconds.
 * @example
 * timedKeyframes({ alpha: [0, 1, 1, 0] }, [0, 0.25, 0.75, 1], 1);
 * // { alpha: [{ from: 0, to: 1, duration: 0.25 }, { to: 1, duration: 0.5 }, { to: 0, duration: 0.25 }] }
 */
export function timedKeyframes(
    keyframes: Record<string, number[]>,
    times: number[],
    duration: number,
): Record<string, TimedKeyframe[]> {
    const result: Record<string, TimedKeyframe[]> = {};
    for (const [property, values] of Object.entries(keyframes)) {
        const tweens: TimedKeyframe[] = values.map((to, index) => ({
            to,
            duration: ((times[index] ?? 1) - (index === 0 ? 0 : (times[index - 1] ?? 1))) * duration,
        }));
        // A zero-length first tween is not rendered by Anime.js before the next one starts: the value at offset 0
        // becomes the `from` of the next tween instead.
        if (tweens.length > 1 && tweens[0].duration === 0) {
            const [first, second, ...others] = tweens;
            result[property] = [{ from: first.to, ...second }, ...others];
        } else {
            result[property] = tweens;
        }
    }
    return result;
}
