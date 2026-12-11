import { default as PIXI } from "@drincs/pixi-vn/pixi.js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { canvas, transitions } from "../src/canvas";
import { filters } from "../src/filters";
import { tickers } from "../src/tickers";
import { splitTimedKeyframes } from "./helpers/timed-keyframes";
import { animateCall } from "./helpers/animate-call";

/**
 * `animateOldComponentOut`: when an `xIn` replaces an existing element, the replaced one leaves with the
 * matching `xOut` (started together with the in) instead of just waiting under the new one.
 */
describe("animateOldComponentOut", () => {
    const elements = new Map<string, any>();

    function sprite() {
        return new PIXI.Sprite(PIXI.Texture.WHITE) as any;
    }

    beforeEach(() => {
        // GlitchFilter draws its displacement texture; jsdom has no 2D canvas context.
        vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
            clearRect: () => {},
            fillRect: () => {},
            set fillStyle(_: unknown) {},
        } as unknown as CanvasRenderingContext2D);
        elements.clear();
        elements.set("alias", sprite());
        vi.spyOn(canvas, "find").mockImplementation((alias: string) => elements.get(alias));
        vi.spyOn(canvas, "editAlias").mockImplementation((from: string, to: string) => {
            elements.set(to, elements.get(from));
            elements.delete(from);
        });
        vi.spyOn(canvas, "add").mockImplementation((alias: string, element: any) => {
            elements.set(alias, element);
        });
        vi.spyOn(canvas, "copyCanvasElementProperty").mockImplementation(() => {});
        vi.spyOn(tickers, "transfer").mockImplementation(() => {});
        vi.spyOn(tickers, "completeOnStepEnd").mockImplementation(() => {});
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    function spyFilters() {
        let n = 0;
        return vi.spyOn(filters, "animate").mockImplementation(() => `ticker-${n++}`);
    }

    test.each(["glitchIn", "warpIn"] as const)("%s holds the new image until the exit finishes, including its delay", async (transition) => {
        const spy = spyFilters();
        const animate = vi.spyOn(canvas, "animate").mockReturnValue({ id: "visibility" } as any);
        const next = sprite();
        await transitions[transition]("alias", next, { duration: 2, delay: 0.3 });
        expect(next.alpha).toBe(0);
        const visibility = animate.mock.calls.find(c => c[0] === "alias")!;
        expect(animateCall(visibility).options).toMatchObject({ duration: 0.5, delay: 2.3 });
        const oldFade = animate.mock.calls.find(c => c[0] !== "alias")!;
        expect(animateCall(oldFade).options).toMatchObject({ duration: 0.5, delay: 1.8 });
        for (const call of spy.mock.calls.filter(c => c[0] === "alias")) {
            expect(call[3]).toMatchObject({ duration: 2, delay: 2.3 });
        }
        expect(tickers.completeOnStepEnd).toHaveBeenCalledWith({ id: "visibility" });
    });

    test.each(["glitchIn", "warpIn"] as const)("%s still waits with fadeComponent false", async (transition) => {
        spyFilters();
        const animate = vi.spyOn(canvas, "animate").mockReturnValue({ id: "visibility" } as any);
        const next = sprite();
        next.alpha = 0.6;
        await transitions[transition]("alias", next, { duration: 2, delay: 0.3, fadeComponent: false });
        expect(next.alpha).toBe(0);
        const call = animateCall(animate.mock.calls[0]);
        expect(call.keyframes).toEqual({ alpha: [0, 0.6] });
        expect(call.options.duration).toBe(0);
        // Starts once the old component has left: its own delay plus the exit duration.
        expect(call.options.delay).toBe(2.3);
    });

    test.each(["glitchIn", "warpIn"] as const)("%s does not wait without an exit animation", async (transition) => {
        const spy = spyFilters();
        vi.spyOn(canvas, "animate").mockReturnValue({ id: "visibility" } as any);
        for (const fresh of [false, true]) {
            if (fresh) elements.clear();
            spy.mockClear();
            await transitions[transition]("alias", sprite(), { duration: 2, delay: 0.3, animateOldComponentOut: false });
            for (const call of spy.mock.calls) {
                expect(call[0]).toBe("alias");
                expect(call[3]).toMatchObject({ delay: 0.3 });
            }
        }
    });

    test("flash replacement stages clean filters and a serializable cut instead of a timeout", async () => {
        const spy = spyFilters();
        const animate = vi.spyOn(canvas, "animate").mockReturnValue({ id: "visibility-ticker" } as any);
        const timeout = vi.spyOn(globalThis, "setTimeout");
        const old = elements.get("alias");
        old.alpha = 0.7;
        const next = sprite();
        const ids = await transitions.flashIn("alias", next, { color: 0xff0033, duration: 0.3, holdDuration: 0.05, pulses: 3, delay: 0.4 });
        expect(ids).toHaveLength(4);
        expect(timeout).not.toHaveBeenCalled();
        expect(old.filters).toHaveLength(1);
        expect(next.filters).toHaveLength(1);
        expect(next.alpha).toBe(0);
        expect(vi.mocked(canvas.copyCanvasElementProperty).mock.invocationCallOrder[0]).toBeLessThan(spy.mock.invocationCallOrder[0]);
        const outgoing = spy.mock.calls.find((c) => c[0] === "alias_temp_flash")!;
        const incoming = spy.mock.calls.find((c) => c[0] === "alias")!;
        expect((outgoing[3] as any).aliasToRemoveAfter).toEqual(["alias_temp_flash"]);
        const incomingAlpha = splitTimedKeyframes((incoming[2] as any).alpha);
        expect(incomingAlpha.values).toEqual([1, 1, 0]);
        const timing = incoming[3] as any;
        expect(timing.duration).toBeCloseTo(1.95);
        expect(timing.delay).toBe(0.4);
        expect(animate).toHaveBeenCalledTimes(2);
        const visibilityTimes = splitTimedKeyframes(animateCall(animate.mock.calls[1]).keyframes.alpha).times;
        // A hard cut: two keyframes at the same offset, the moment the incoming overlay starts fading.
        expect(visibilityTimes[1]).toBe(visibilityTimes[2]);
        expect(visibilityTimes[1]).toBeCloseTo(incomingAlpha.times[1]);
        const visibility = animateCall(animate.mock.calls[1]).options;
        expect(visibility.duration).toBe(timing.duration);
        expect(visibility.delay).toBe(timing.delay);
        expect(tickers.completeOnStepEnd).toHaveBeenCalledTimes(4);
    });

    test("flash replacement respects completeOnContinue false", async () => {
        spyFilters();
        vi.spyOn(canvas, "animate").mockReturnValue({ id: "visibility-ticker" } as any);
        await transitions.flashIn("alias", sprite(), { completeOnContinue: false });
        expect(tickers.completeOnStepEnd).not.toHaveBeenCalled();
    });

    test.each([undefined, 180, -180, 0])("twistIn angle %s: replacement rotates both images in the same sense", async (angle) => {
        const spy = spyFilters();
        await transitions.twistIn("alias", sprite(), { angle, fadeComponent: false });
        const incoming = spy.mock.calls.find((c) => c[0] === "alias")!;
        const outgoing = spy.mock.calls.find((c) => c[0] === "alias_temp_twist")!;
        const wound = ((angle ?? 540) * Math.PI) / 180;
        expect((incoming[2] as any).angle).toEqual([wound, 0]);
        expect((outgoing[2] as any).angle).toEqual([0, -wound]);
        expect((outgoing[3] as any).aliasToRemoveAfter).toContain("alias_temp_twist");
    });

    test.each([undefined, "inward", "outward"] as const)("splitIn direction %s: replacement uses complementary masks", async (direction) => {
        const spy = spyFilters();
        await transitions.splitIn("alias", sprite(), { direction, orientation: "horizontal", origin: 0.25 });
        const incoming = spy.mock.calls.find((c) => c[0] === "alias")!;
        const outgoing = spy.mock.calls.find((c) => c[0] === "alias_temp_split")!;
        expect((incoming[7] as any).config).toMatchObject({ direction: direction ?? "inward", orientation: "horizontal", origin: 0.25 });
        expect((outgoing[7] as any).config).toMatchObject({ direction: direction === "outward" ? "inward" : "outward", origin: 0.25 });
        expect(incoming[2]).toEqual({ value: [0, 1] });
        expect(outgoing[2]).toEqual({ value: [1, 0] });
        expect((outgoing[3] as any).aliasToRemoveAfter).toContain("alias_temp_split");
    });

    test.each([
        [undefined, 1, 1],
        ["up-left", 1, 1],
        ["up-right", -1, 1],
        ["down-left", 1, -1],
        ["down-right", -1, -1],
    ] as const)("pixelateIn direction %s: replacement keeps both components drifting together", async (direction, x, y) => {
        const spy = spyFilters();
        await transitions.pixelateIn("alias", sprite(), { direction, pixelSize: 24 });

        const incoming = spy.mock.calls.find((c) => c[0] === "alias")!;
        const outgoing = spy.mock.calls.find((c) => c[0] === "alias_temp_pixelate")!;
        expect(incoming[2]).toEqual({ sizeX: [24 * x, x], sizeY: [24 * y, y] });
        expect(outgoing[2]).toEqual({ sizeX: [-x, -24 * x], sizeY: [-y, -24 * y] });
        // Filters must already have their first keyframe before any animation tick or render.
        expect((incoming[1] as any).sizeX).toBe(24 * x);
        expect((incoming[1] as any).sizeY).toBe(24 * y);
        expect((outgoing[1] as any).sizeX).toBe(-x);
        expect((outgoing[1] as any).sizeY).toBe(-y);
        expect((outgoing[3] as any).aliasToRemoveAfter).toContain("alias_temp_pixelate");
    });

    test("pixelateIn can leave the old component untouched", async () => {
        const spy = spyFilters();
        await transitions.pixelateIn("alias", sprite(), { direction: "down-right", animateOldComponentOut: false });
        expect(spy).toHaveBeenCalledTimes(1);
        expect((spy.mock.calls[0][3] as any).aliasToRemoveAfter).toContain("alias_temp_pixelate");
    });

    test("wipeIn: by default the replaced element leaves with wipeOut, from the opposite side", async () => {
        const spy = spyFilters();
        const ids = await transitions.wipeIn("alias", sprite(), { duration: 1 });

        expect(spy).toHaveBeenCalledTimes(2);
        expect(spy.mock.calls.map((c) => c[0]).sort()).toEqual(["alias", "alias_temp_wipe"]);
        expect(ids).toHaveLength(2);
        // The old element's own ticker removes it, nothing is left waiting on the new element's one.
        const newOptions = spy.mock.calls.find((c) => c[0] === "alias")![3] as any;
        expect(newOptions.aliasToRemoveAfter ?? []).not.toContain("alias_temp_wipe");
        const oldOptions = spy.mock.calls.find((c) => c[0] === "alias_temp_wipe")![3] as any;
        expect(oldOptions.aliasToRemoveAfter).toContain("alias_temp_wipe");
    });

    test("wipeIn: animateOldComponentOut false leaves the replaced element untouched until the in ends", async () => {
        const spy = spyFilters();
        const ids = await transitions.wipeIn("alias", sprite(), { animateOldComponentOut: false });

        expect(spy).toHaveBeenCalledTimes(1);
        expect(ids).toHaveLength(1);
        expect((spy.mock.calls[0][3] as any).aliasToRemoveAfter).toContain("alias_temp_wipe");
    });

    test("wipeIn without a replaced element only runs the in animation", async () => {
        elements.clear();
        const spy = spyFilters();
        await transitions.wipeIn("alias", sprite());
        expect(spy).toHaveBeenCalledTimes(1);
    });

    test("irisIn: the replaced element leaves with the opposite circle (grows -> hole that grows)", async () => {
        const spy = spyFilters();
        await transitions.irisIn("alias", sprite(), { duration: 1 });

        expect(spy).toHaveBeenCalledTimes(2);
        const inValues = (spy.mock.calls.find((c) => c[0] === "alias")![2] as any).value;
        const outValues = (spy.mock.calls.find((c) => c[0] === "alias_temp_iris")![2] as any).value;
        // in: circle grows 0 -> 1 (image seen through it). out: hole grows 0 -> 1 (image seen around it).
        expect(inValues).toEqual([0, 1]);
        expect(outValues).toEqual([0, 1]);
    });

    test("irisIn direction contract: a hole shrinks until the whole image is shown", async () => {
        elements.clear();
        const spy = spyFilters();
        await transitions.irisIn("alias", sprite(), { direction: "contract" });
        expect((spy.mock.calls[0][2] as any).value).toEqual([1, 0]);
    });

    test("irisOut direction contract: the hole grows until the image is gone", () => {
        const spy = spyFilters();
        transitions.irisOut("alias", { direction: "contract" });
        expect((spy.mock.calls[0][2] as any).value).toEqual([0, 1]);
    });

    test("tvIn: the new element only starts once the replaced one has finished turning off", async () => {
        const animate = vi.spyOn(canvas, "animate").mockReturnValue({ id: "canvas-ticker" } as any);
        const spy = spyFilters();
        await transitions.tvIn("alias", sprite(), { duration: 2 });

        // The old element's tvOut (canvas.animate on "alias_temp_tv") has no delay...
        const oldCall = animate.mock.calls.find((c) => c[0] === "alias_temp_tv");
        expect(oldCall).toBeDefined();
        expect(animateCall(oldCall!).options.delay).toBeUndefined();
        // ...and every ticker of the new element is delayed by the old one's duration.
        const newCall = animate.mock.calls.find((c) => c[0] === "alias");
        expect(animateCall(newCall!).options.delay).toBe(2);
        const newFilterCalls = spy.mock.calls.filter((c) => c[0] === "alias");
        expect(newFilterCalls.length).toBeGreaterThan(0);
        for (const call of newFilterCalls) {
            expect((call[3] as any).delay).toBe(2);
        }
    });

    test("rippleIn: the replaced element is dissolved, together with the in", async () => {
        const spy = spyFilters();
        const animate = vi.spyOn(canvas, "animate").mockReturnValue({ id: "canvas-ticker" } as any);
        await transitions.rippleIn("alias", sprite(), { duration: 1 });

        const dissolve = animate.mock.calls.find((c) => c[0] === "alias_temp_ripple");
        expect(dissolve).toBeDefined();
        expect((dissolve![1] as any).alpha).toBe(0);
        expect(spy.mock.calls.some((c) => c[0] === "alias")).toBe(true);
    });

    test("moveIn: animateOldComponentOut animates the replaced element out", async () => {
        const animate = vi.spyOn(canvas, "animate").mockReturnValue({ id: "canvas-ticker" } as any);
        await transitions.moveIn("alias", sprite(), { animateOldComponentOut: true });
        expect(animate.mock.calls.some((c) => c[0] === "alias_temp_movein")).toBe(true);
    });

    test("moveIn: the removeOldComponentWithMoveOut alias (removed in v1.10.0) is no longer read", async () => {
        const animate = vi.spyOn(canvas, "animate").mockReturnValue({ id: "canvas-ticker" } as any);
        await transitions.moveIn("alias", sprite(), { removeOldComponentWithMoveOut: true } as any);
        expect(animate.mock.calls.some((c) => c[0] === "alias_temp_movein")).toBe(false);
    });

    test("moveIn: animateOldComponentOut is off by default", async () => {
        const animate = vi.spyOn(canvas, "animate").mockReturnValue({ id: "canvas-ticker" } as any);
        await transitions.moveIn("alias", sprite());
        expect(animate.mock.calls.some((c) => c[0] === "alias_temp_movein")).toBe(false);
    });
});

describe("mask transitions survive a save restore / step back", () => {
    test("a MotionFilterTicker rebuilt from its saved args (valueRef only) can be constructed and drives the mask", async () => {
        const { default: MotionFilterTicker } = await import("../src/motion/components/MotionFilterTicker");
        const config = {
            kind: "iris",
            originX: 0.5,
            originY: 0.5,
            aspect: 1,
            invert: false,
            bounds: { x: 0, y: 0, width: 10, height: 10 },
        };
        const args = {
            keyframes: { value: [0, 1] },
            options: { duration: 1 },
            valueRef: { alias: "alias", config: JSON.parse(JSON.stringify(config)) },
        };
        // No live filter/apply/cleanup: exactly what `RegisteredTickers.getInstance` has after a restore.
        const target = new PIXI.Sprite(PIXI.Texture.WHITE) as any;
        vi.spyOn(canvas, "find").mockReturnValue(target);
        expect(() => new MotionFilterTicker(args as any)).not.toThrow();
        // The mask is already in place when the ticker is rebuilt, before the first frame is rendered.
        expect(target.mask).toBeTruthy();
    });

    test("rebuilding a mask ticker with no canvas (headless) does not throw", async () => {
        const { default: MotionFilterTicker } = await import("../src/motion/components/MotionFilterTicker");
        const config = { kind: "wipe", angle: 0, invert: false, bounds: { x: 0, y: 0, width: 10, height: 10 } };
        vi.spyOn(canvas, "find").mockImplementation(() => {
            throw new Error("no canvas");
        });
        expect(
            () =>
                new MotionFilterTicker({
                    keyframes: { value: [0, 1] },
                    options: { duration: 1 },
                    valueRef: { alias: "alias", config },
                } as any),
        ).not.toThrow();
    });
});

describe("twist filters don't share their center", () => {
    test("two twisted elements of different sizes each get their own offset", async () => {
        const small = new PIXI.Sprite(PIXI.Texture.WHITE) as any;
        small.width = 100;
        small.height = 100;
        const big = new PIXI.Sprite(PIXI.Texture.WHITE) as any;
        big.width = 600;
        big.height = 400;
        big.x = 500;
        const elements = new Map<string, any>([
            ["small", small],
            ["big", big],
        ]);
        vi.spyOn(canvas, "find").mockImplementation((alias: string) => elements.get(alias));
        vi.spyOn(filters, "animate").mockReturnValue("ticker");

        await transitions.twistOut("small");
        await transitions.twistOut("big");

        const smallFilter = small.filters[0];
        const bigFilter = big.filters[0];
        expect(smallFilter).not.toBe(bigFilter);
        // Each center is in its own element's filter area, so the small one can't equal the big one's.
        expect(smallFilter.offsetX).not.toBe(bigFilter.offsetX);
        expect(smallFilter.offsetY).not.toBe(bigFilter.offsetY);
    });
});
