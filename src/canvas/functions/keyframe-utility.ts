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
            duration:
                ((times[index] ?? 1) - (index === 0 ? 0 : (times[index - 1] ?? 1))) * duration,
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

/**
 * Turns the values an effect computed from the current value of a property (`from`) into Anime.js relative values,
 * each one relative to the previous: `"+=10"`, `"-=20"`, ... (or `"*=1.2"`, ... with `operator: "*"`, for a scale).
 * The animation then starts from whatever value the property has, and a keyframe the Anime.js editor writes back
 * into the code leaves the others relative, so they still follow the element.
 * @param from The value the property has when the effect starts.
 * @param values The absolute values of the keyframes. The first is where the animation starts.
 * @param operator `"+"` to add the difference, `"*"` to multiply by the ratio. With `"*"`, a value of `0` makes every
 * keyframe absolute, since a ratio from it does not exist.
 */
export function relativeKeyframes(
    from: number,
    values: number[],
    operator: "+" | "*" = "+",
): (number | string)[] {
    // 15 significant digits: drops the binary noise (0.30000000000000004) without losing precision.
    const round = (value: number) => Number(value.toPrecision(15));
    if (operator === "*") {
        if (from === 0 || values.includes(0)) {
            return values;
        }
        return values.map(
            (value, index) => `*=${round(value / (index === 0 ? from : values[index - 1]))}`,
        );
    }
    return values.map((value, index) => {
        const delta = round(value - (index === 0 ? from : values[index - 1]));
        return delta < 0 ? `-=${-delta}` : `+=${delta}`;
    });
}
