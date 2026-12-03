import { default as PIXI } from "@drincs/pixi-vn/pixi.js";
import { engine } from "animejs";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { canvas } from "../src/canvas";
import RegisteredTickers from "../src/tickers/decorators/RegisteredTickers";
import { tickers } from "../src/tickers";
import {
    animate,
    animejs,
    createTimeline,
    getAnimejsDriver,
    setAnimejsDriver,
    trackAnimation,
} from "../src/animejs";
import AnimejsTicker from "../src/animejs/components/AnimejsTicker";

/**
 * Anime.js reads the time with `performance.now` bound at import, so the clock is replaced before it is imported
 * (`vi.hoisted` runs first). Time then only moves when a test moves it, and it never goes back: the engine ignores
 * timestamps older than the last one it saw.
 */
const clock = vi.hoisted(() => {
    const state = { time: 10_000 };
    performance.now = () => state.time;
    return state;
});

/**
 * Drives the Anime.js engine deterministically: the driver gets a PixiJS ticker that never starts by itself, and the
 * tests move time forward by calling `ticker.update()`.
 */
function useManualDriver() {
    const ticker = new PIXI.Ticker();
    ticker.autoStart = false;
    setAnimejsDriver({ mode: "pixi", ticker, autoStart: false });
    return {
        ticker,
        advance(ms: number) {
            const step = 16;
            let remaining = ms;
            while (remaining > 0) {
                const chunk = Math.min(step, remaining);
                clock.time += chunk;
                ticker.update(clock.time);
                remaining -= chunk;
            }
        },
    };
}

type Element = { x: number; alpha: number; scale: { x: number; y: number }; pivot: { x: number; y: number } };
const createElement = (): Element => ({ x: 0, alpha: 1, scale: { x: 1, y: 1 }, pivot: { x: 0, y: 0 } });

let elements: Record<string, Element> = {};
const cleanups: (() => void)[] = [];

beforeEach(() => {
    elements = { a: createElement(), b: createElement() };
    vi.spyOn(canvas, "find").mockImplementation(((alias: string) => elements[alias]) as any);
});

afterEach(() => {
    cleanups.splice(0).forEach((cleanup) => cleanup());
    tickers.removeAll();
    vi.restoreAllMocks();
});

describe("driver", () => {
    test("the pixi mode turns off the Anime.js loop and the animejs mode turns it back on", () => {
        useManualDriver();
        expect(engine.useDefaultMainLoop).toBe(false);
        expect(engine.pauseOnDocumentHidden).toBe(false);
        expect(getAnimejsDriver().mode).toBe("pixi");

        setAnimejsDriver({ mode: "animejs" });
        expect(engine.useDefaultMainLoop).toBe(true);
        expect(getAnimejsDriver().ticker).toBeUndefined();
        // Leaves the engine stopped for the other tests.
        useManualDriver();
    });

    /** A PixiJS ticker whose start/stop are only recorded, so no real animation frame is requested. */
    function createAutoDriver() {
        const ticker = new PIXI.Ticker();
        const start = vi.spyOn(ticker, "start").mockImplementation(() => {});
        const stop = vi.spyOn(ticker, "stop").mockImplementation(() => {});
        setAnimejsDriver({ mode: "pixi-auto", ticker });
        return { start, stop };
    }

    test("pixi-auto starts the ticker when an animation runs and stops it when none is left", () => {
        const { start, stop } = createAutoDriver();
        expect(start).not.toHaveBeenCalled();

        const animation = animate({ x: 0 }, { x: 10, duration: 1000, autoplay: false });
        expect(start).not.toHaveBeenCalled();
        animation.play();
        expect(start).toHaveBeenCalledTimes(1);
        expect(getAnimejsDriver().running).toBe(1);
        animation.pause();
        expect(stop).toHaveBeenCalledTimes(1);
        expect(getAnimejsDriver().running).toBe(0);
        animation.revert();
        useManualDriver();
    });

    test("pixi-auto keeps the ticker running until every animation is done", () => {
        const { start, stop } = createAutoDriver();
        const first = animate({ x: 0 }, { x: 10, duration: 1000 });
        const second = animate({ x: 0 }, { x: 10, duration: 1000 });
        expect(getAnimejsDriver().running).toBe(2);
        expect(start).toHaveBeenCalledTimes(1);
        first.pause();
        expect(stop).not.toHaveBeenCalled();
        second.pause();
        expect(stop).toHaveBeenCalledTimes(1);
        first.revert();
        second.revert();
        useManualDriver();
    });

    test("trackAnimation is idempotent per animation", () => {
        useManualDriver();
        const animation = trackAnimation(
            (animate as any)({ x: 0 }, { x: 1, duration: 100, autoplay: false }),
            false,
        );
        animation.play();
        animation.play();
        animation.pause();
        expect(getAnimejsDriver().running).toBe(0);
        animation.revert();
    });
});

describe("raw animate / createTimeline", () => {
    test("animate advances a plain object with the driver ticker and resolves at the end", async () => {
        const { advance } = useManualDriver();
        const target = { x: 0 };
        const animation = animate(target, { x: 100, duration: 1000, ease: "linear" });
        cleanups.push(() => animation.revert());
        advance(500);
        expect(target.x).toBeGreaterThan(30);
        expect(target.x).toBeLessThan(70);
        advance(700);
        expect(target.x).toBe(100);
        await expect(animation.then(() => "done")).resolves.toBe("done");
    });

    test("createTimeline can call functions at a position", () => {
        const { advance } = useManualDriver();
        const target = { x: 0 };
        const calls: string[] = [];
        const timeline = createTimeline()
            .add(target, { x: 10, duration: 200, ease: "linear" })
            .call(() => calls.push("middle"), 300)
            .add(target, { x: 20, duration: 200, ease: "linear" });
        cleanups.push(() => timeline.revert());
        advance(150);
        expect(calls).toEqual([]);
        advance(600);
        expect(calls).toEqual(["middle"]);
        expect(target.x).toBe(20);
    });
});

describe("animejs.animate (tracked)", () => {
    test("animates canvas elements by alias, including scaleX and pivotX", () => {
        const { advance } = useManualDriver();
        const id = animejs.animate(
            ["a", "b"],
            { x: 100, scaleX: 3, pivotX: 10 },
            { duration: 1000, ease: "linear" },
        );
        expect(id).toBeDefined();
        advance(2000);
        for (const alias of ["a", "b"]) {
            expect(elements[alias].x).toBe(100);
            expect(elements[alias].scale.x).toBe(3);
            expect(elements[alias].pivot.x).toBe(10);
        }
        expect(elements.a.scale.y).toBe(1);
    });

    test("rejects keyframes that cannot be saved (circular data)", () => {
        useManualDriver();
        const circular: Record<string, unknown> = {};
        circular.self = circular;
        expect(() => animejs.animate("a", { x: circular })).toThrow();
    });

    test("calls tickers.onComplete with the options of the animation when it ends", () => {
        const { advance } = useManualDriver();
        const onComplete = vi.spyOn(tickers, "onComplete");
        const id = animejs.animate("a", { x: 10 }, { duration: 100, aliasToRemoveAfter: "b", tickerAliasToResume: ["c"] });
        advance(300);
        expect(onComplete).toHaveBeenCalledWith(
            id,
            expect.objectContaining({
                aliasToRemoveAfter: ["b"],
                tickerAliasToResume: ["c"],
                tickerIdToResume: [],
                stopTicker: false,
            }),
        );
    });

    test("supports loop, alternate and a spring ease", () => {
        const { advance } = useManualDriver();
        animejs.animate("a", { x: 100 }, { duration: 1000, ease: "linear", loop: 1, alternate: true });
        advance(1500);
        expect(elements.a.x).toBeGreaterThan(30);
        expect(elements.a.x).toBeLessThan(70);
        advance(1000);
        expect(elements.a.x).toBe(0);

        animejs.animate("b", { x: 100 }, { spring: { bounce: 0.3 } });
        advance(4000);
        expect(elements.b.x).toBeCloseTo(100, 0);
    });

    test("complete() is synchronous and applies the final state", () => {
        useManualDriver();
        const onComplete = vi.spyOn(tickers, "onComplete");
        const ticker = new AnimejsTicker(
            { keyframes: { x: 50 }, options: { duration: 1000 } },
            { canvasElementAliases: ["a"] },
        );
        ticker.start();
        ticker.complete();
        expect(elements.a.x).toBe(50);
        expect(onComplete).toHaveBeenCalledTimes(1);
    });

    test("pause(), play() and stop()", () => {
        const { advance } = useManualDriver();
        const ticker = new AnimejsTicker(
            { keyframes: { x: 100 }, options: { duration: 1000, ease: "linear" } },
            { canvasElementAliases: ["a"] },
        );
        ticker.start();
        advance(200);
        const reached = elements.a.x;
        expect(reached).toBeGreaterThan(0);
        ticker.pause();
        expect(ticker.paused).toBe(true);
        advance(300);
        expect(elements.a.x).toBe(reached);
        ticker.play();
        expect(ticker.paused).toBe(false);
        advance(100);
        expect(elements.a.x).toBeGreaterThan(reached);
        ticker.stop();
        const stoppedAt = elements.a.x;
        ticker.play();
        advance(300);
        expect(elements.a.x).toBe(stoppedAt);
    });

    test("autoplay: false does not start on start()", () => {
        const { advance } = useManualDriver();
        const ticker = new AnimejsTicker(
            { keyframes: { x: 100 }, options: { duration: 100, autoplay: false } },
            { canvasElementAliases: ["a"] },
        );
        ticker.start();
        advance(300);
        expect(elements.a.x).toBe(0);
    });
});

describe("save and restore", () => {
    test("args are serializable and expose the time reached", () => {
        const { advance } = useManualDriver();
        const ticker = new AnimejsTicker(
            { keyframes: { x: 100 }, options: { duration: 1000, ease: "linear" } },
            { canvasElementAliases: ["a"] },
        );
        ticker.start();
        advance(500);
        const args = JSON.parse(JSON.stringify(ticker.args));
        expect(args.time).toBeGreaterThan(300);
        expect(args.time).toBeLessThan(700);
        expect(args.keyframes).toEqual({ x: 100 });
        expect(args.startState).toEqual({ "a.x": 0 });
        ticker.stop();
    });

    test("a ticker rebuilt from saved args resumes where it was, without a jump", () => {
        const { advance } = useManualDriver();
        elements.a.x = 50; // the element is already half way
        const ticker = RegisteredTickers.getInstance<any>(
            "animejs",
            {
                keyframes: { x: 100 },
                options: { duration: 1000, ease: "linear" },
                startState: { "a.x": 0 },
                time: 500,
            },
            { canvasElementAliases: ["a"] },
        );
        expect(ticker).toBeInstanceOf(AnimejsTicker);
        ticker!.start();
        // From 0 to 100, at 500 ms: 50. No write to the first keyframe in between.
        expect(elements.a.x).toBe(50);
        advance(250);
        expect(elements.a.x).toBeGreaterThan(70);
        advance(600);
        expect(elements.a.x).toBe(100);
    });

    test("the one ticker class is registered, for animations, sequences and filters", () => {
        expect(RegisteredTickers.get("animejs")).toBe(AnimejsTicker);
    });

    test("the saved time is the time inside the animation, not the time of the ticker or of the game", () => {
        const { advance } = useManualDriver();
        // The driver ticker keeps running for a long time before the animation starts.
        advance(3_600_000);
        const ticker = new AnimejsTicker(
            { keyframes: { x: 100 }, options: { duration: 1000, ease: "linear" } },
            { canvasElementAliases: ["a"] },
        );
        ticker.start();
        advance(400);
        const time = ticker.args.time as number;
        expect(time).toBeGreaterThan(300);
        expect(time).toBeLessThan(500);
        ticker.stop();
    });

    test.each([false, true])(
        "an infinite loop saves only the position inside the loop (alternate=%s)",
        (alternate) => {
            const { advance } = useManualDriver();
            const options = { duration: 1000, ease: "linear", loop: true, alternate };
            const ticker = new AnimejsTicker({ keyframes: { x: 100 }, options }, { canvasElementAliases: ["a"] });
            ticker.start();
            advance(10 * 60 * 1000 + 250); // ten minutes and a quarter of a cycle
            const x = elements.a.x;
            const cycle = alternate ? 2000 : 1000;
            const args = JSON.parse(JSON.stringify(ticker.args));
            expect(args.time).toBeLessThan(cycle);
            ticker.stop();

            // Rebuilt from that value, it is at the same position, and it goes on in the same direction.
            elements.a.x = 0;
            const restored = new AnimejsTicker(args, { canvasElementAliases: ["a"] });
            restored.start();
            expect(elements.a.x).toBeCloseTo(x, 0);
            // ...and keeps going along the same wave (a triangle with `alternate`, a saw without).
            advance(100);
            const m = (args.time + 100) % cycle;
            const expected = alternate && m > 1000 ? (2000 - m) / 10 : m / 10;
            expect(Math.abs(elements.a.x - expected)).toBeLessThan(3);
            restored.stop();
        },
    );
});

describe("animejs.sequence", () => {
    test("places the steps on the timeline, with positions and labels", () => {
        const { advance } = useManualDriver();
        animejs.sequence([
            { target: "a", keyframes: { x: 100 }, options: { duration: 500, ease: "linear" } },
            { label: "second" },
            { target: "b", keyframes: { x: 40 }, options: { duration: 500, ease: "linear" }, position: "second" },
            { target: "a", keyframes: { alpha: 0 }, options: { duration: 500, ease: "linear" }, position: "<" },
        ]);
        advance(250);
        expect(elements.a.x).toBeGreaterThan(30);
        expect(elements.a.x).toBeLessThan(70);
        expect(elements.b.x).toBe(0);
        advance(250 + 250);
        expect(elements.a.x).toBe(100);
        expect(elements.b.x).toBeGreaterThan(10);
        advance(1000);
        expect(elements.b.x).toBe(40);
        expect(elements.a.alpha).toBe(0);
    });

    test("collects the aliases of every step", () => {
        useManualDriver();
        const id = animejs.sequence([
            { target: "a", keyframes: { x: 1 } },
            { label: "x" },
            { target: ["a", "b"], keyframes: { x: 2 } },
        ]);
        const ticker = tickers.find(id!) as AnimejsTicker;
        expect(ticker.canvasElementAliases).toEqual(["a", "b"]);
    });
});

describe("animejs.animateFilter", () => {
    test("animates the properties of a live filter and cleans up at the end", () => {
        const { advance } = useManualDriver();
        const filter = new PIXI.BlurFilter({ strength: 0 });
        const cleanup = vi.fn();
        animejs.animateFilter("a", filter, { strength: 10 }, { duration: 500, ease: "linear" }, undefined, undefined, cleanup);
        advance(250);
        expect(filter.strength).toBeGreaterThan(2);
        expect(filter.strength).toBeLessThan(8);
        expect(cleanup).not.toHaveBeenCalled();
        advance(600);
        expect(filter.strength).toBe(10);
        expect(cleanup).toHaveBeenCalledTimes(1);
    });

    test("without a filter, apply receives the animated number", () => {
        const { advance } = useManualDriver();
        const apply = vi.fn();
        animejs.animateFilter("a", undefined, { value: [0, 1] }, { duration: 500, ease: "linear" }, undefined, apply);
        advance(700);
        expect(apply).toHaveBeenCalled();
        expect(apply).toHaveBeenLastCalledWith(1);
    });

    test("a filter animation needs a filter or an apply callback, and its args never contain the filter", () => {
        useManualDriver();
        // A saved filter animation whose filter is gone, and that has nothing else to drive, cannot be rebuilt.
        expect(
            () => new AnimejsTicker({ keyframes: { value: [0, 1] }, filterRef: { alias: "missing", index: 0 } }),
        ).toThrow();
        const ticker = new AnimejsTicker(
            { keyframes: { strength: 10 }, options: { duration: 100 } },
            { filter: new PIXI.BlurFilter() },
        );
        expect(() => JSON.stringify(ticker.args)).not.toThrow();
        expect("filter" in ticker.args).toBe(false);
    });
});
