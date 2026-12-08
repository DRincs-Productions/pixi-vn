import { fromAnimeAnimation, fromAnimeSequence } from "@drincs/pixi-vn/animejs";
import { toAnimeKeyframes, toAnimePosition, toAnimeTiming } from "@animejs/interfaces/AnimationOptions";
import { describe, expect, it } from "vitest";

describe("converting Anime.js authoring data", () => {
    it("splits animation parameters, converts timing and leaves the input intact", () => {
        const parameters = {
            id: "Hero entrance",
            x: [100, 200],
            alpha: [{ to: 1, duration: 800, delay: 50 }],
            duration: 900,
            delay: 150,
            loopDelay: 200,
            loop: 2,
            ease: "outQuad",
            alternate: true,
        };
        const { keyframes, options } = fromAnimeAnimation(parameters);

        expect(keyframes).toEqual({ x: [100, 200], alpha: [{ to: 1, duration: 0.8, delay: 0.05 }] });
        expect(options).toEqual({ duration: 0.9, delay: 0.15, loopDelay: 0.2, loop: 2, ease: "outQuad", alternate: true });
        const { id, ...nativeParameters } = parameters;
        expect({ ...toAnimeKeyframes(keyframes), ...toAnimeTiming(options) }).toEqual(nativeParameters);
        expect(keyframes.x).not.toBe(parameters.x);
        expect(parameters.alpha[0].duration).toBe(800);
    });

    it("converts duration keyframes and the perceived duration of a spring", () => {
        expect(
            fromAnimeAnimation({
                keyframes: [{ x: 200, duration: 400 }],
                spring: { bounce: 0.3, duration: 800 },
            }),
        ).toEqual({
            keyframes: { keyframes: [{ x: 200, duration: 0.4 }] },
            options: { spring: { bounce: 0.3, duration: 0.8 } },
        });
    });

    it("converts timeline playback options and positions for different aliases", () => {
        const targets = ["a", "b"];
        const { steps, options } = fromAnimeSequence(
            [
                { label: "intro", position: 500 },
                { target: targets, parameters: { x: 200, duration: 800 }, position: "intro+=250" },
                { target: "c", parameters: { y: 50 }, position: "<<-=125" },
                { target: "c", parameters: { y: 0 }, position: "*=0.5" },
                { target: "c", parameters: { alpha: 0 }, position: "intro" },
                { target: "c", parameters: { alpha: 1 }, position: "1000" },
            ],
            { id: "Entrance", loopDelay: 500, loop: true },
        );
        expect(options).toEqual({ loopDelay: 0.5, loop: true });
        expect(steps).toEqual([
            { label: "intro", position: 0.5 },
            { target: ["a", "b"], keyframes: { x: 200 }, options: { duration: 0.8 }, position: "intro+=0.25" },
            { target: "c", keyframes: { y: 50 }, options: {}, position: "<<-=0.125" },
            { target: "c", keyframes: { y: 0 }, options: {}, position: "*=0.5" },
            { target: "c", keyframes: { alpha: 0 }, options: {}, position: "intro" },
            { target: "c", keyframes: { alpha: 1 }, options: {}, position: 1 },
        ]);
        expect(steps.map(({ position }) => toAnimePosition(position))).toEqual([
            500, "intro+=250", "<<-=125", "*=0.5", "intro", 1000,
        ]);
        expect("target" in steps[1] && steps[1].target).not.toBe(targets);
    });

    it("rejects values whose semantics cannot be transferred", () => {
        expect(() => fromAnimeAnimation({ delay: () => 10 })).toThrow(/delay/);
        expect(() => fromAnimeAnimation({ x: [{ to: () => 100 }] })).toThrow(/x\[0\]\.to/);
        expect(() => fromAnimeAnimation({ x: new Date() })).toThrow(/x/);
        expect(() => fromAnimeAnimation({ onComplete: () => {} })).toThrow(/onComplete/);
        expect(() => fromAnimeSequence([], { defaults: { duration: 500 } })).toThrow(/defaults/);
        const circular: Record<string, unknown> = {};
        circular.to = circular;
        expect(() => fromAnimeAnimation({ x: circular })).toThrow(/x\.to/);
    });
});
