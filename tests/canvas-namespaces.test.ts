import { afterEach, describe, expect, test, vi } from "vitest";
import * as canvasExports from "../src/canvas";
import { effects, transitions } from "../src/canvas";

afterEach(() => vi.restoreAllMocks());

describe("canvas transition and effect namespaces", () => {
    test("exposes every transition through transitions", () => {
        expect(Object.keys(transitions).sort()).toEqual([
            "blurIn",
            "blurOut",
            "flashIn",
            "flashOut",
            "glitchIn",
            "glitchOut",
            "irisIn",
            "irisOut",
            "moveIn",
            "moveOut",
            "noiseDissolveIn",
            "noiseDissolveOut",
            "pinchIn",
            "pinchOut",
            "pixelateIn",
            "pixelateOut",
            "pushIn",
            "pushOut",
            "removeWithDissolve",
            "removeWithFade",
            "rippleIn",
            "rippleOut",
            "showWithDissolve",
            "showWithFade",
            "splitIn",
            "splitOut",
            "tvIn",
            "tvOut",
            "twistIn",
            "twistOut",
            "warpIn",
            "warpOut",
            "wipeIn",
            "wipeOut",
            "zoomIn",
            "zoomOut",
        ]);
        expect(Object.values(transitions).every((transition) => typeof transition === "function")).toBe(true);
    });

    test("exposes canvas effects through effects", () => {
        expect(Object.keys(effects).sort()).toEqual([
            "blurPulseEffect",
            "bounceEffect",
            "chromaticAberrationEffect",
            "desaturateEffect",
            "glitchEffect",
            "glowPulseEffect",
            "hopEffect",
            "nodEffect",
            "pulseEffect",
            "punchEffect",
            "radialBlurEffect",
            "shakeEffect",
            "shockwaveEffect",
            "swayEffect",
            "vignettePulseEffect",
            "wiggleEffect",
        ]);
        expect(Object.values(effects).every((effect) => typeof effect === "function")).toBe(true);
    });
});

describe("legacy canvas exports (removed in v1.10.0)", () => {
    test.each([
        "showWithDissolve",
        "removeWithDissolve",
        "showWithFade",
        "removeWithFade",
        "moveIn",
        "moveOut",
        "zoomIn",
        "zoomOut",
        "pushIn",
        "pushOut",
        "shakeEffect",
    ])("%s is only available through its namespace", (name) => {
        expect(canvasExports).not.toHaveProperty(name);
        expect(typeof (transitions as any)[name] === "function" || typeof (effects as any)[name] === "function").toBe(true);
    });
});
