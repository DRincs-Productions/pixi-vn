import { describe, expect, test } from "vitest";
import { timedKeyframes } from "../src/canvas/functions/keyframe-utility";
import { splitTimedKeyframes } from "./helpers/timed-keyframes";

describe("timedKeyframes", () => {
    test("each value lasts from the previous offset to its own; the value at offset 0 is the start", () => {
        expect(timedKeyframes({ alpha: [0, 1, 1, 0] }, [0, 0.25, 0.75, 1], 1000)).toEqual({
            alpha: [
                { from: 0, to: 1, duration: 250 },
                { to: 1, duration: 500 },
                { to: 0, duration: 250 },
            ],
        });
    });

    test("a first offset after 0 keeps a tween from the current value", () => {
        expect(timedKeyframes({ x: [5, 10] }, [0.5, 1], 100)).toEqual({
            x: [
                { to: 5, duration: 50 },
                { to: 10, duration: 50 },
            ],
        });
    });

    test("every property gets the same offsets", () => {
        const result = timedKeyframes({ scaleX: [1, 1, 0], scaleY: [1, 0.1, 0.1] }, [0, 0.5, 1], 400);
        expect(result.scaleX.map((k) => k.duration)).toEqual([200, 200]);
        expect(result.scaleY.map((k) => k.duration)).toEqual([200, 200]);
    });

    test("a repeated offset is a hard cut (a zero-length tween)", () => {
        const { alpha } = timedKeyframes({ alpha: [1, 1, 0, 0] }, [0, 0.5, 0.5, 1], 100);
        expect(alpha.map((k) => k.duration)).toEqual([50, 0, 50]);
    });

    test("the total duration is kept and the values and offsets can be read back", () => {
        const { alpha } = timedKeyframes({ alpha: [0, 1, 0] }, [0, 0.25, 1], 800);
        expect(alpha.reduce((sum, k) => sum + k.duration, 0)).toBe(800);
        expect(splitTimedKeyframes(alpha)).toEqual({ values: [0, 1, 0], times: [0, 0.25, 1] });
    });
});
