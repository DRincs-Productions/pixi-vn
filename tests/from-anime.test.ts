import { fromAnimeAnimation, fromAnimeSequence } from "@drincs/pixi-vn/animejs";
import { toAnimeKeyframes, toAnimeTiming } from "@animejs/interfaces/AnimationOptions";
import { describe, expect, it } from "vitest";

describe("converting Anime.js authoring data", () => {
    it("splits animation parameters, keeps timing in seconds and leaves the input intact", () => {
        const parameters = {
            id: "Hero entrance",
            x: [100, 200],
            alpha: [{ to: 1, duration: 0.8, delay: 0.05 }],
            duration: 0.9,
            delay: 0.15,
            loopDelay: 0.2,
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
        expect(parameters.alpha[0].duration).toBe(0.8);
    });

    it("keeps duration keyframes and the perceived duration of a spring", () => {
        expect(
            fromAnimeAnimation({
                keyframes: [{ x: 200, duration: 0.4 }],
                spring: { bounce: 0.3, duration: 0.8 },
            }),
        ).toEqual({
            keyframes: { keyframes: [{ x: 200, duration: 0.4 }] },
            options: { spring: { bounce: 0.3, duration: 0.8 } },
        });
    });

    it("converts timeline playback options and keeps positions for different aliases", () => {
        const targets = ["a", "b"];
        const { steps, options } = fromAnimeSequence(
            [
                { label: "intro", position: 0.5 },
                { target: targets, parameters: { x: 200, duration: 0.8 }, position: "intro+=0.25" },
                { target: "c", parameters: { y: 50 }, position: "<<-=0.125" },
                { target: "c", parameters: { y: 0 }, position: "*=0.5" },
                { target: "c", parameters: { alpha: 0 }, position: "intro" },
                { target: "c", parameters: { alpha: 1 }, position: "1" },
            ],
            { id: "Entrance", loopDelay: 0.5, loop: true },
        );
        expect(options).toEqual({ loopDelay: 0.5, loop: true });
        expect(steps).toEqual([
            { label: "intro", position: 0.5 },
            { target: ["a", "b"], keyframes: { x: 200 }, options: { duration: 0.8 }, position: "intro+=0.25" },
            { target: "c", keyframes: { y: 50 }, options: {}, position: "<<-=0.125" },
            { target: "c", keyframes: { y: 0 }, options: {}, position: "*=0.5" },
            { target: "c", keyframes: { alpha: 0 }, options: {}, position: "intro" },
            { target: "c", keyframes: { alpha: 1 }, options: {}, position: "1" },
        ]);
        expect("target" in steps[1] && steps[1].target).not.toBe(targets);
    });

    it("rejects values whose semantics cannot be transferred", () => {
        expect(() => fromAnimeAnimation({ delay: () => 10 })).toThrow(/delay/);
        expect(() => fromAnimeAnimation({ x: [{ to: () => 100 }] })).toThrow(/x\[0\]\.to/);
        expect(() => fromAnimeAnimation({ x: new Date() })).toThrow(/x/);
        expect(() => fromAnimeAnimation({ onComplete: () => {} })).toThrow(/onComplete/);
        expect(() => fromAnimeSequence([], { defaults: { duration: 0.5 } })).toThrow(/defaults/);
        const circular: Record<string, unknown> = {};
        circular.to = circular;
        expect(() => fromAnimeAnimation({ x: circular })).toThrow(/x\.to/);
    });
});
