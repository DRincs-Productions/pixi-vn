import { default as PIXI } from "@drincs/pixi-vn/pixi.js";
import { engine } from "animejs";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { canvas, effects } from "../src/canvas";
import { timedKeyframes } from "../src/canvas/functions/keyframe-utility";
import { filters } from "../src/filters";
import RegisteredTickers from "../src/tickers/decorators/RegisteredTickers";
import { tickers } from "../src/tickers";
import {
    animate,
    animejs,
    createTimeline,
    getAnimejsDriver,
    setAnimejsDriver,
    timeline,
    trackAnimation,
} from "../src/animejs";
import { PixiError } from "../src/core";
import AnimejsTicker from "../src/animejs/components/AnimejsTicker";
import { toAnimeKeyframes } from "../src/animejs/interfaces/AnimationOptions";

/**
 * Anime.js reads the time with `performance.now` bound at import, which happens in the setup files, so the tests
 * drive the controllable clock installed by tests/webaudio-setup.ts. Time then only moves when a test moves it, and
 * it never goes back: the engine ignores timestamps older than the last one it saw.
 */
const clock: { time: number } = (globalThis as any).__pixivnTestClock;
clock.time = Math.max(10_000, performance.now());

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

describe("raw animate / createTimeline (times in seconds, like the rest of Pixi'VN)", () => {
    test("animate advances a plain object with the driver ticker and resolves at the end", async () => {
        const { advance } = useManualDriver();
        const target = { x: 0 };
        const animation = animate(target, { x: 100, duration: 1, ease: "linear" });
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
            .add(target, { x: 10, duration: 0.2, ease: "linear" })
            .call(() => calls.push("middle"), 0.3)
            .add(target, { x: 20, duration: 0.2, ease: "linear" });
        cleanups.push(() => timeline.revert());
        advance(150);
        expect(calls).toEqual([]);
        advance(600);
        expect(calls).toEqual(["middle"]);
        expect(target.x).toBe(20);
    });
});

describe("timeline (declarative)", () => {
    test("adds the animation steps in order, one after the other by default", () => {
        const { advance } = useManualDriver();
        const a = { x: 0 };
        const b = { x: 0 };
        const tl = timeline([
            { targets: a, parameters: { x: 100, duration: 0.2, ease: "linear" } },
            { targets: b, parameters: { x: 50, duration: 0.2, ease: "linear" } },
        ]);
        cleanups.push(() => tl.revert());
        expect(tl.duration).toBe(0.4);
        advance(210);
        expect(a.x).toBe(100);
        expect(b.x).toBeLessThan(10);
        advance(250);
        expect(b.x).toBe(50);
    });

    test("respects the positions of the steps", () => {
        useManualDriver();
        const a = { x: 0 };
        const tl = timeline(
            [
                { targets: a, parameters: { x: 10, duration: 0.2 } },
                { targets: { y: 0 }, parameters: { y: 1, duration: 0.1 }, position: "<<" },
                { targets: { z: 0 }, parameters: { z: 1, duration: 0.1 }, position: "+=0.3" },
                { targets: { w: 0 }, parameters: { w: 1, duration: 0.1 }, position: 1 },
            ],
            { autoplay: false },
        );
        cleanups.push(() => tl.revert());
        // a: 0-0.2, y: 0-0.1 (with a), z: 0.5-0.6 (0.3 after the end), w: 1-1.1.
        expect(tl.duration).toBe(1.1);
    });

    test("calls the callbacks at their position, in both the function and the object form", () => {
        const { advance } = useManualDriver();
        const calls: string[] = [];
        const tl = timeline([
            { targets: { x: 0 }, parameters: { x: 1, duration: 0.2 } },
            { call: () => calls.push("function") },
            { call: { callback: () => calls.push("object") }, position: 0.4 },
        ]);
        cleanups.push(() => tl.revert());
        advance(100);
        expect(calls).toEqual([]);
        advance(150);
        expect(calls).toEqual(["function"]);
        advance(200);
        expect(calls).toEqual(["function", "object"]);
    });

    test("a label can be used as the position of the next steps", () => {
        useManualDriver();
        const tl = timeline(
            [
                { targets: { x: 0 }, parameters: { x: 1, duration: 0.3 } },
                { label: "mark", position: 0.1 },
                { targets: { y: 0 }, parameters: { y: 1, duration: 0.1 }, position: "mark" },
            ],
            { autoplay: false },
        );
        cleanups.push(() => tl.revert());
        expect(tl.labels.mark).toBe(0.1);
        // x: 0-0.3, y: 0.1-0.2: the label does not extend the timeline.
        expect(tl.duration).toBe(0.3);
    });

    test("adds timers", () => {
        const { advance } = useManualDriver();
        const onComplete = vi.fn();
        const tl = timeline([{ timer: { duration: 0.2, onComplete } }, { timer: { duration: 0.1 }, position: 0.5 }]);
        cleanups.push(() => tl.revert());
        expect(tl.duration).toBe(0.6);
        advance(150);
        expect(onComplete).not.toHaveBeenCalled();
        advance(100);
        expect(onComplete).toHaveBeenCalledTimes(1);
    });

    test("syncs an existing animation inside the timeline", () => {
        const { advance } = useManualDriver();
        const target = { x: 0 };
        const synced = animate(target, { x: 100, duration: 0.2, ease: "linear", autoplay: false });
        const tl = timeline([{ timer: { duration: 0.1 } }, { sync: synced }]);
        cleanups.push(() => tl.revert());
        expect(tl.duration).toBe(0.3);
        advance(90);
        expect(target.x).toBe(0);
        advance(310);
        expect(target.x).toBe(100);
    });

    test("passes the options to the timeline", () => {
        const { advance } = useManualDriver();
        const onComplete = vi.fn();
        const target = { x: 0 };
        const tl = timeline([{ targets: target, parameters: { x: 10, duration: 0.1 } }], { loop: 1, onComplete });
        cleanups.push(() => tl.revert());
        advance(150);
        expect(onComplete).not.toHaveBeenCalled();
        advance(100);
        expect(onComplete).toHaveBeenCalledTimes(1);
    });

    test("an unknown step throws a PixiError", () => {
        useManualDriver();
        expect(() => timeline([{ targets: { x: 0 }, parameters: { x: 1 } }, { wrong: 1 } as any])).toThrow(
            PixiError,
        );
        expect(getAnimejsDriver().running).toBe(0);
    });
});

describe("canvas.animate in the style of Anime.js (properties and options in one object)", () => {
    test("splits the options from the properties, and saves them as before", () => {
        const { advance } = useManualDriver();
        const id = canvas.animate("a", { x: 100, alpha: [1, 0], duration: 0.5, ease: "linear", completeOnContinue: false })?.id;
        const args = tickers.find(id!)!.args;
        expect(args.keyframes).toEqual({ x: 100, alpha: [1, 0] });
        expect(args.options).toEqual({ duration: 0.5, ease: "linear", completeOnContinue: false });
        advance(250);
        expect(elements.a.x).toBeCloseTo(50, 0);
        advance(400);
        expect(elements.a.x).toBe(100);
        expect(elements.a.alpha).toBe(0);
    });

    test("takes the priority as third argument", () => {
        useManualDriver();
        const id = canvas.animate("a", { x: 10, duration: 1 }, PIXI.UPDATE_PRIORITY.HIGH)?.id;
        expect(tickers.find(id!)!.priority).toBe(PIXI.UPDATE_PRIORITY.HIGH);
    });

    test("gives the id to Anime.js, so tools such as the Anime.js editor can find the animation", () => {
        useManualDriver();
        const id = canvas.animate("a", { id: "Hero lift", x: 10, duration: 1 })?.id;
        const ticker = tickers.find(id!) as AnimejsTicker;
        expect(ticker.args.options).toMatchObject({ id: "Hero lift" });
        expect((ticker.animation as any).id).toBe("Hero lift");
    });

    test("the deprecated keyframes/options form ignores the id", () => {
        useManualDriver();
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        const id = canvas.animate("a", { id: "In keyframes", x: 10 } as any, { id: "In options", duration: 1 } as any);
        const ticker = tickers.find(id!) as AnimejsTicker;
        expect(ticker.args.keyframes).toEqual({ x: 10 });
        expect(ticker.args.options).toEqual({ duration: 1 });
        expect((ticker.animation as any).id).not.toBe("In keyframes");
        expect((ticker.animation as any).id).not.toBe("In options");
        expect(warn.mock.calls.some(([message]) => String(message).includes("`id` is ignored"))).toBe(true);
    });

    test("the keyframes/options form still works, and warns once that it is deprecated", () => {
        const { advance } = useManualDriver();
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        canvas.animate("a", { x: 100 }, { duration: 0.5, ease: "linear" });
        canvas.animate("b", { x: 100 }, { duration: 0.5, ease: "linear" });
        advance(600);
        expect(elements.a.x).toBe(100);
        expect(elements.b.x).toBe(100);
        const deprecations = warn.mock.calls.filter(([message]) => String(message).includes("deprecated"));
        expect(deprecations.length).toBeLessThanOrEqual(1);
        canvas.animate("a", { x: 0, duration: 0.5 });
        expect(warn.mock.calls.filter(([message]) => String(message).includes("deprecated"))).toEqual(deprecations);
    });
});

describe("controls returned by canvas.animate and canvas.timeline", () => {
    test("canvas.animate returns the controls of its ticker; the deprecated forms keep returning the id", () => {
        useManualDriver();
        vi.spyOn(console, "warn").mockImplementation(() => {});
        const controls = canvas.animate("a", { x: 100, duration: 1 });
        expect(controls).toBeTypeOf("object");
        expect(tickers.find(controls!.id)).toBeInstanceOf(AnimejsTicker);

        const oldForm = canvas.animate("a", { x: 100 }, { duration: 1 });
        expect(oldForm).toBeTypeOf("string");
        const sequenceForm = canvas.animate("a", [[{ x: 1 }, { duration: 1 }]]);
        expect(sequenceForm).toBeTypeOf("string");
        expect(tickers.find(sequenceForm!)).toBeInstanceOf(AnimejsTicker);
    });

    test("pause() and resume() go through the ticker, and paused reflects them", () => {
        const { advance } = useManualDriver();
        const controls = canvas.animate("a", { x: 100, duration: 1, ease: "linear" })!;
        advance(200);
        const reached = elements.a.x;
        expect(controls.paused).toBe(false);

        expect(controls.pause()).toBe(controls);
        expect(controls.paused).toBe(true);
        expect(tickers.find(controls.id)!.paused).toBe(true);
        advance(400);
        expect(elements.a.x).toBe(reached);

        expect(controls.resume()).toBe(controls);
        expect(controls.paused).toBe(false);
        advance(200);
        expect(elements.a.x).toBeGreaterThan(reached);
    });

    test("complete() jumps to the end and runs the completion of the ticker", async () => {
        useManualDriver();
        const other = canvas.animate("b", { x: 100, duration: 1 })!.pause();
        const controls = canvas.animate("a", { x: 100, duration: 1, tickerIdToResume: other.id })!;
        await controls.complete();
        expect(elements.a.x).toBe(100);
        expect(tickers.find(controls.id)).toBeUndefined();
        expect(other.paused).toBe(false);
    });

    test("remove() stops the animation without completing it", () => {
        const { advance } = useManualDriver();
        const controls = canvas.animate("a", { x: 100, duration: 1, ease: "linear" })!;
        advance(200);
        const reached = elements.a.x;
        controls.remove();
        expect(tickers.find(controls.id)).toBeUndefined();
        expect(controls.paused).toBe(false);
        advance(400);
        expect(elements.a.x).toBe(reached);
    });

    test("the controls keep working after the ticker is rebuilt from a save, with the same id", () => {
        const { advance } = useManualDriver();
        const controls = canvas.animate("a", { x: 100, duration: 1, ease: "linear" })!;
        advance(200);
        controls.pause();
        // What a save keeps, and how canvas.restore rebuilds it (same id, paused again).
        const saved = JSON.parse(JSON.stringify(tickers.find(controls.id)!.args));
        tickers.removeAll();
        const ticker = RegisteredTickers.getInstance<any>("animejs", saved, {
            id: controls.id,
            canvasElementAliases: ["a"],
        })!;
        tickers.add(["a"], ticker);
        ticker.pause();

        expect(controls.paused).toBe(true);
        const reached = elements.a.x;
        controls.resume();
        advance(200);
        expect(elements.a.x).toBeGreaterThan(reached);
    });

    test("the sequence form of canvas.animate warns once that it is deprecated", () => {
        useManualDriver();
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        canvas.animate("a", [[{ x: 1 }, { duration: 1 }]]);
        canvas.animate("b", [[{ x: 1 }, { duration: 1 }]]);
        const deprecations = warn.mock.calls.filter(([message]) => String(message).includes("canvas.timeline"));
        expect(deprecations.length).toBeLessThanOrEqual(1);
    });
});

describe("canvas.timeline", () => {
    test("adds the steps in order, with positions and labels, and plays them", () => {
        const { advance } = useManualDriver();
        const controls = canvas
            .timeline()
            .add("a", { x: 100, duration: 0.5, ease: "linear" })
            .add("b", { x: 100, duration: 0.5, ease: "linear" }, "<<")
            .label("hit")
            .add("a", { alpha: 0, duration: 0.5, ease: "linear" }, "hit+=0.25")
            .play();
        expect(controls).toBeTypeOf("object");
        advance(250);
        expect(elements.a.x).toBeGreaterThan(30);
        expect(elements.b.x).toBeGreaterThan(30);
        expect(elements.b.x).toBeLessThan(70);
        advance(400); // 0.65 s: both moves ended, the fade has not started yet
        expect(elements.a.x).toBe(100);
        expect(elements.b.x).toBe(100);
        expect(elements.a.alpha).toBe(1);
        advance(350); // 1 s: half of the fade
        expect(elements.a.alpha).toBeGreaterThan(0.3);
        expect(elements.a.alpha).toBeLessThan(0.7);
        advance(400);
        expect(elements.a.alpha).toBe(0);
    });

    test("saves plain data: split properties and timing, targets, labels and the ids for the Anime.js editor", () => {
        useManualDriver();
        const controls = canvas
            .timeline({ id: "Intro", loop: 1 }, PIXI.UPDATE_PRIORITY.HIGH)
            .add("a", { id: "Slide", x: 100, duration: 0.8 })
            .label("hit")
            .add(["a", "b"], { alpha: 0, duration: 0.4 }, "hit")
            .play()!;
        const ticker = tickers.find(controls.id) as AnimejsTicker;
        expect(ticker.priority).toBe(PIXI.UPDATE_PRIORITY.HIGH);
        expect(ticker.canvasElementAliases).toEqual(["a", "b"]);
        expect(JSON.parse(JSON.stringify(ticker.args.sequence))).toEqual([
            { target: "a", keyframes: { x: 100 }, options: { id: "Slide", duration: 0.8 } },
            { label: "hit" },
            { target: ["a", "b"], keyframes: { alpha: 0 }, options: { duration: 0.4 }, position: "hit" },
        ]);
        expect(ticker.args.options).toEqual({ id: "Intro", loop: 1 });
        expect((ticker.animation as any).id).toBe("Intro");
    });

    test("accepts canvas elements as well as aliases", () => {
        useManualDriver();
        (elements.a as any).label = "a";
        const controls = canvas.timeline().add(elements.a as any, { x: 1, duration: 1 }).play()!;
        expect(tickers.find(controls.id)!.canvasElementAliases).toEqual(["a"]);
    });

    test("play() returns the same controls as canvas.animate", async () => {
        const { advance } = useManualDriver();
        const controls = canvas.timeline().add("a", { x: 100, duration: 1, ease: "linear" }).play()!;
        advance(200);
        controls.pause();
        expect(controls.paused).toBe(true);
        const reached = elements.a.x;
        advance(300);
        expect(elements.a.x).toBe(reached);
        controls.resume();
        await controls.complete();
        expect(elements.a.x).toBe(100);
        expect(tickers.find(controls.id)).toBeUndefined();
    });

    test("only plain data is kept: a function forced past the types is not saved", () => {
        useManualDriver();
        const controls = canvas
            .timeline()
            .add("a", { x: (() => 1) as any, alpha: 0, duration: 1 })
            .play()!;
        const ticker = tickers.find(controls.id) as AnimejsTicker;
        expect(ticker.args.sequence![0]).toMatchObject({ keyframes: { alpha: 0 } });
        expect("x" in (ticker.args.sequence![0] as any).keyframes).toBe(false);
    });
});

describe("animejs.animate (tracked)", () => {
    test("animates canvas elements by alias, including scaleX and pivotX", () => {
        const { advance } = useManualDriver();
        const id = animejs.animate(
            ["a", "b"],
            { x: 100, scaleX: 3, pivotX: 10 },
            { duration: 1, ease: "linear" },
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

    test("an ease given as four numbers is a cubic Bézier curve, and stays serializable", () => {
        const { advance } = useManualDriver();
        const id = animejs.animate("a", { x: 100 }, { duration: 1, ease: [0.9, 0, 1, 0.1] });
        expect(tickers.find(id!)?.args.options.ease).toEqual([0.9, 0, 1, 0.1]);
        advance(500);
        // A strong ease-in: far behind the linear 50 at half time.
        expect(elements.a.x).toBeLessThan(15);
        advance(600);
        expect(elements.a.x).toBe(100);
    });

    test("an unknown ease name (e.g. a motion one) logs a warning", () => {
        useManualDriver();
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        animejs.animate("a", { x: 1 }, { duration: 0.1, ease: "outQuad" });
        animejs.animate("a", { x: 1 }, { duration: 0.1, ease: "outBack(2)" });
        expect(warn).not.toHaveBeenCalled();
        animejs.animate("a", { x: 1 }, { duration: 0.1, ease: "easeInOut" });
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0].join(" "))).toContain("easeInOut");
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
        const id = animejs.animate("a", { x: 10 }, { duration: 0.1, aliasToRemoveAfter: "b", tickerAliasToResume: ["c"] });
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
        animejs.animate("a", { x: 100 }, { duration: 1, ease: "linear", loop: 1, alternate: true });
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
            { keyframes: { x: 50 }, options: { duration: 1 } },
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
            { keyframes: { x: 100 }, options: { duration: 1, ease: "linear" } },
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
            { keyframes: { x: 100 }, options: { duration: 0.1, autoplay: false } },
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
            { keyframes: { x: 100 }, options: { duration: 1, ease: "linear" } },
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
                options: { duration: 1, ease: "linear" },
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
            { keyframes: { x: 100 }, options: { duration: 1, ease: "linear" } },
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
            const options = { duration: 1, ease: "linear", loop: true, alternate };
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

describe("canvas.animate (through Anime.js)", () => {
    test("the keyframes form animates canvas elements and returns the ticker id", () => {
        const { advance } = useManualDriver();
        const id = canvas.animate(["a", "b"], { x: 100, alpha: [1, 0] }, { duration: 1, ease: "linear" });
        expect(id).toBeDefined();
        expect(tickers.find(id!)).toBeInstanceOf(AnimejsTicker);
        advance(500);
        expect(elements.a.x).toBeGreaterThan(30);
        expect(elements.a.x).toBeLessThan(70);
        advance(700);
        expect(elements.a.x).toBe(100);
        expect(elements.b.alpha).toBe(0);
    });

    test("the sequence form plays the segments one after the other, or at their position", () => {
        const { advance } = useManualDriver();
        const id = canvas.animate("a", [
            [{ x: 100 }, { duration: 0.5, ease: "linear" }],
            [{ alpha: 0 }, { duration: 0.5, ease: "linear", position: "<<" }],
            [{ scaleX: 2 }],
        ]);
        expect(id).toBeDefined();
        expect(tickers.find(id!)?.args.sequence).toEqual([
            { target: "a", keyframes: { x: 100 }, options: { duration: 0.5, ease: "linear" } },
            { target: "a", keyframes: { alpha: 0 }, options: { duration: 0.5, ease: "linear" }, position: "<<" },
            { target: "a", keyframes: { scaleX: 2 }, options: {} },
        ]);
        advance(250);
        // The first two segments run together; the third waits for them.
        expect(elements.a.x).toBeGreaterThan(30);
        expect(elements.a.alpha).toBeLessThan(0.7);
        expect(elements.a.scale.x).toBe(1);
        advance(2000);
        expect(elements.a.x).toBe(100);
        expect(elements.a.alpha).toBe(0);
        expect(elements.a.scale.x).toBe(2);
    });

    test("a later segment animating the same property starts from where the previous one ended", () => {
        const { advance } = useManualDriver();
        canvas.animate("a", [
            [{ x: 100 }, { duration: 1, ease: "linear" }],
            [{ scaleX: -1 }, { duration: 0.2, ease: "linear" }],
            [{ x: 0 }, { duration: 1, ease: "linear" }],
        ]);
        advance(1000);
        expect(elements.a.x).toBe(100);
        advance(250);
        expect(elements.a.scale.x).toBe(-1);
        advance(450);
        // Half way back, not already at the end.
        expect(elements.a.x).toBeGreaterThan(30);
        expect(elements.a.x).toBeLessThan(70);
        advance(700);
        expect(elements.a.x).toBe(0);
    });

    test("keyframes with their own duration (timedKeyframes) reach each value at its offset", () => {
        const { advance } = useManualDriver();
        canvas.animate(
            "a",
            timedKeyframes({ alpha: [0, 1, 1, 0] }, [0, 0.25, 0.75, 1], 1),
            { ease: "linear" },
        );
        advance(10);
        expect(elements.a.alpha).toBeLessThan(0.1);
        advance(240);
        expect(elements.a.alpha).toBeCloseTo(1, 1);
        advance(400);
        expect(elements.a.alpha).toBe(1);
        advance(250);
        expect(elements.a.alpha).toBeLessThan(0.5);
        advance(200);
        expect(elements.a.alpha).toBe(0);
    });

    test("filters.animate drives a filter through Anime.js", () => {
        const { advance } = useManualDriver();
        const filter = { strength: 0 } as any;
        (elements.a as any).filters = [filter];
        const id = filters.animate("a", filter, { strength: [0, 10] }, { duration: 0.2, ease: "linear" });
        expect(tickers.find(id!)).toBeInstanceOf(AnimejsTicker);
        advance(100);
        expect(filter.strength).toBeGreaterThan(3);
        expect(filter.strength).toBeLessThan(7);
        advance(200);
        expect(filter.strength).toBe(10);
    });
});

describe("times in seconds", () => {
    test("the Anime.js engine works in seconds", () => {
        expect(engine.timeUnit).toBe("s");
    });

    test("toAnimeKeyframes keeps the times of nested tweens and the values", () => {
        const keyframes = {
            x: 100,
            alpha: [0, 1],
            y: { to: 10, duration: 0.5, delay: 0.1, ease: "linear" },
            scaleX: [{ from: 0, to: 1, duration: 0.25 }, { to: 2, duration: 0.75 }],
        };
        expect(toAnimeKeyframes(keyframes)).toEqual(keyframes);
    });

    test("the saved time stays in milliseconds, as in the saves of v1.10.x", () => {
        const { advance } = useManualDriver();
        const id = canvas.animate("a", { x: 100 }, { duration: 1, ease: "linear" });
        advance(400);
        const args = tickers.find(id!)!.args;
        expect(args.time).toBeGreaterThan(300);
        expect(args.time).toBeLessThan(500);
        const restored = new AnimejsTicker({ ...args, time: 500 }, { canvasElementAliases: ["b"] });
        expect(restored.animation.currentTime).toBeCloseTo(0.5);
        restored.animation.revert();
    });

    test("delay and a position in seconds", () => {
        const { advance } = useManualDriver();
        canvas.animate("a", { x: 100 }, { duration: 0.2, delay: 0.3, ease: "linear" });
        canvas.animate("b", [
            [{ x: 100 }, { duration: 0.2, ease: "linear" }],
            [{ alpha: 0 }, { duration: 0.2, ease: "linear", position: "+=0.3" }],
        ]);
        advance(250);
        expect(elements.a.x).toBe(0);
        expect(elements.b.x).toBe(100);
        advance(200);
        expect(elements.a.x).toBeGreaterThan(30);
        expect(elements.b.alpha).toBe(1);
        advance(200);
        expect(elements.a.x).toBe(100);
        expect(elements.b.alpha).toBeLessThan(0.7);
        advance(200);
        expect(elements.b.alpha).toBe(0);
    });

    test("loopDelay is in seconds, and the saved time of an infinite loop includes it", () => {
        const { advance } = useManualDriver();
        const ticker = new AnimejsTicker(
            { keyframes: { x: 100 }, options: { duration: 0.2, loopDelay: 0.3, loop: true, ease: "linear" } },
            { canvasElementAliases: ["a"] },
        );
        ticker.start();
        advance(300); // inside the pause after the first iteration
        expect(elements.a.x).toBe(100);
        advance(300); // the second iteration has started again from 0
        expect(elements.a.x).toBeLessThan(70);
        advance(60_000);
        expect(ticker.args.time).toBeLessThan(500);
        ticker.stop();
    });
});

test("legacy tickers are registered only when the optional motion subpath is loaded", async () => {
    await import("../src");
    const aliases = ["motion", "motion-sequence", "motion-filter"];
    expect(RegisteredTickers.has("animejs")).toBe(true);
    for (const alias of aliases) {
        expect(RegisteredTickers.has(alias)).toBe(false);
    }

    await import("@drincs/pixi-vn/motion");
    for (const alias of aliases) {
        expect(RegisteredTickers.has(alias)).toBe(true);
    }
});

describe("Game.init", () => {
    test("animationDriver configures the Anime.js driver", async () => {
        const { Game } = await import("../src");
        await Game.init(undefined as any, { animationDriver: { mode: "animejs" } } as any);
        expect(getAnimejsDriver().mode).toBe("animejs");
        expect(engine.useDefaultMainLoop).toBe(true);
        // Leaves the engine stopped for the other tests.
        useManualDriver();
    });
});

describe("animejs.sequence", () => {
    test("places the steps on the timeline, with positions and labels", () => {
        const { advance } = useManualDriver();
        animejs.sequence([
            { target: "a", keyframes: { x: 100 }, options: { duration: 0.5, ease: "linear" } },
            { label: "second" },
            { target: "b", keyframes: { x: 40 }, options: { duration: 0.5, ease: "linear" }, position: "second" },
            { target: "a", keyframes: { alpha: 0 }, options: { duration: 0.5, ease: "linear" }, position: "<" },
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

    test('"<<" starts a step together with the previous one, "<" when the previous one ends', () => {
        const { advance } = useManualDriver();
        animejs.sequence([
            { target: "a", keyframes: { x: 100 }, options: { duration: 0.5, ease: "linear" } },
            { target: "b", keyframes: { x: 100 }, options: { duration: 0.5, ease: "linear" }, position: "<<" },
            { target: "a", keyframes: { alpha: 0 }, options: { duration: 0.5, ease: "linear" }, position: "<" },
        ]);
        advance(250);
        expect(elements.b.x).toBeGreaterThan(30);
        expect(elements.b.x).toBeLessThan(70);
        expect(elements.a.alpha).toBe(1);
        advance(500);
        expect(elements.b.x).toBe(100);
        expect(elements.a.alpha).toBeGreaterThan(0.3);
        expect(elements.a.alpha).toBeLessThan(0.7);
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
        animejs.animateFilter("a", filter, { strength: 10 }, { duration: 0.5, ease: "linear" }, undefined, undefined, cleanup);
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
        animejs.animateFilter("a", undefined, { value: [0, 1] }, { duration: 0.5, ease: "linear" }, undefined, apply);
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
            { keyframes: { strength: 10 }, options: { duration: 0.1 } },
            { filter: new PIXI.BlurFilter() },
        );
        expect(() => JSON.stringify(ticker.args)).not.toThrow();
        expect("filter" in ticker.args).toBe(false);
    });
});

describe("integration with the tickers manager", () => {
    test("completeOnContinue registers the ticker to be completed at the end of the step", () => {
        useManualDriver();
        const completeOnStepEnd = vi.spyOn(tickers, "completeOnStepEnd");
        const id = animejs.animate("a", { x: 10 }, { duration: 1, completeOnContinue: true });
        expect(completeOnStepEnd).toHaveBeenCalledWith({ id });

        completeOnStepEnd.mockClear();
        const sequenceId = animejs.sequence([{ target: "a", keyframes: { x: 1 } }], { completeOnContinue: true });
        expect(completeOnStepEnd).toHaveBeenCalledWith({ id: sequenceId });

        completeOnStepEnd.mockClear();
        animejs.animate("a", { x: 10 }, { duration: 1 });
        expect(completeOnStepEnd).not.toHaveBeenCalled();
    });

    test("tickers.pause / tickers.resume by canvas alias pause and resume the animation", () => {
        const { advance } = useManualDriver();
        const id = animejs.animate("a", { x: 100 }, { duration: 1, ease: "linear" });
        advance(200);
        const reached = elements.a.x;
        expect(reached).toBeGreaterThan(0);

        expect(tickers.pause({ canvasAlias: "a" })).toContain(id);
        expect(tickers.find(id!)!.paused).toBe(true);
        advance(400);
        expect(elements.a.x).toBe(reached);

        tickers.resume({ canvasAlias: "a" });
        expect(tickers.find(id!)!.paused).toBe(false);
        advance(200);
        expect(elements.a.x).toBeGreaterThan(reached);
    });
});

describe("canvas elements found again by alias", () => {
    test("an element replaced during the animation keeps being animated", () => {
        const { advance } = useManualDriver();
        animejs.animate("a", { x: 100 }, { duration: 1, ease: "linear" });
        advance(300);
        const old = elements.a;
        const replacement = createElement();
        replacement.x = old.x;
        elements.a = replacement;
        advance(1000);
        expect(replacement.x).toBe(100);
        expect(old.x).toBeLessThan(100);
    });

    test("an element that is not on the canvas does not break the animation", () => {
        const { advance } = useManualDriver();
        const onComplete = vi.spyOn(tickers, "onComplete");
        const id = animejs.animate("missing", { x: 100 }, { duration: 0.2 });
        expect(() => advance(500)).not.toThrow();
        expect(onComplete).toHaveBeenCalledWith(id, expect.anything());
    });

    test("a stopped animation never writes to the element again", () => {
        const { advance } = useManualDriver();
        const ticker = new AnimejsTicker(
            { keyframes: { x: 100 }, options: { duration: 1, ease: "linear" } },
            { canvasElementAliases: ["a"] },
        );
        ticker.start();
        advance(200);
        ticker.stop();
        elements.a.x = -5; // something else takes over the element
        ticker.complete();
        expect(elements.a.x).toBe(-5);
    });
});

describe("save and restore (sequences and filters)", () => {
    test("a sequence rebuilt from saved args resumes at the same point of the timeline", () => {
        const { advance } = useManualDriver();
        const sequence = [
            { target: "a", keyframes: { x: 100 }, options: { duration: 0.5, ease: "linear" } },
            { target: "b", keyframes: { x: 40 }, options: { duration: 0.5, ease: "linear" } },
        ];
        const ticker = new AnimejsTicker({ sequence }, { canvasElementAliases: ["a", "b"] });
        ticker.start();
        advance(750); // a is done, b is half way
        const args = JSON.parse(JSON.stringify(ticker.args));
        ticker.stop();
        expect(args.time).toBeGreaterThan(700);
        expect(args.time).toBeLessThan(800);
        const bAtSave = elements.b.x;

        // The game is loaded again: the elements are recreated with their saved values.
        elements = { a: createElement(), b: createElement() };
        elements.a.x = 100;
        elements.b.x = bAtSave;
        const restored = RegisteredTickers.getInstance<any>("animejs", args, { canvasElementAliases: ["a", "b"] })!;
        restored.start();
        expect(elements.a.x).toBe(100);
        expect(elements.b.x).toBeCloseTo(bAtSave, 0);
        advance(400);
        expect(elements.a.x).toBe(100);
        expect(elements.b.x).toBe(40);
    });

    test("a filter animation is saved by reference and its rebuilt ticker finds the filter and detaches it at the end", () => {
        const { advance } = useManualDriver();
        const filter = new PIXI.BlurFilter({ strength: 0 });
        (elements.a as any).filters = [filter];
        const id = animejs.animateFilter(
            "a",
            filter,
            { strength: 10 },
            { duration: 1, ease: "linear" },
            undefined,
            undefined,
            () => {},
        );
        advance(500);
        const args = JSON.parse(JSON.stringify(tickers.find(id!)!.args));
        expect(args.filterRef).toEqual({ alias: "a", index: 0, detach: true });
        tickers.removeAll();

        // After a load the filter is a new instance, at the same index.
        const reloaded = new PIXI.BlurFilter({ strength: filter.strength });
        const destroy = vi.spyOn(reloaded, "destroy");
        (elements.a as any).filters = [reloaded];
        const restored = RegisteredTickers.getInstance<any>("animejs", args, { canvasElementAliases: ["a"] })!;
        restored.start();
        advance(200);
        expect(reloaded.strength).toBeGreaterThan(5);
        advance(600);
        expect((elements.a as any).filters).toBeNull();
        expect(destroy).toHaveBeenCalledTimes(1);
    });
});

describe("effects with relative keyframes, on the real engine", () => {
    test.each([
        ["swayEffect", () => effects.swayEffect("fox", { duration: 1 }), "x"],
        ["nodEffect", () => effects.nodEffect("fox", { duration: 1, axis: "vertical" }), "y"],
        ["punchEffect", () => effects.punchEffect("fox", { duration: 1 }), "scaleX"],
    ] as const)("%s moves the element from where it is and brings it back", async (_name, run, property) => {
        const { advance } = useManualDriver();
        const fox = new PIXI.Sprite(PIXI.Texture.WHITE);
        fox.position.set(400, 300);
        fox.scale.set(2, 2);
        (elements as any).fox = fox;
        const read = () => (property === "scaleX" ? fox.scale.x : property === "x" ? fox.x : fox.y);
        const from = read();
        await run();
        const seen: number[] = [];
        for (let i = 0; i < 10; i++) {
            advance(100);
            seen.push(read());
        }
        advance(500);
        expect(seen.some((value) => Math.abs(value - from) > 0.01)).toBe(true);
        expect(read()).toBeCloseTo(from, 6);
    });
});
