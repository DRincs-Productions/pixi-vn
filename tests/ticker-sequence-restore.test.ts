import RegisteredTickers from "@tickers/decorators/RegisteredTickers";
import { runTickersSequence, tickers, TickersManagerStatic } from "@tickers/index";
import { afterEach, describe, expect, test, vi } from "vitest";

/**
 * `tickers.addSequence` was removed from the public API in v1.10.0, but saves made with older versions
 * can still contain ticker sequences (`tickersSteps` in the canvas state). `CanvasManager.restore()`
 * puts them back in `TickersManagerStatic._currentTickersSequence` and runs them with
 * `runTickersSequence`: this covers that machinery directly.
 */
const TICKER_ID = "sequence-restore-step";
let instances = 0;

class SequenceStepTicker {
    readonly alias = TICKER_ID;
    readonly id: string;
    args: { name: string };
    duration?: number;
    canvasElementAliases: string[];
    readonly paused = false;
    readonly complete = vi.fn();
    readonly start = vi.fn();
    stop() {}
    pause() {}
    play() {}
    constructor(
        args: { name: string },
        options: { duration?: number; canvasElementAliases?: string[] } = {},
    ) {
        this.args = args;
        this.duration = options.duration;
        this.canvasElementAliases = options.canvasElementAliases ?? [];
        this.id = `${args.name}-${++instances}`;
    }
}
RegisteredTickers.add(SequenceStepTicker as any, TICKER_ID);

function restoreSequence(alias: string, key: string) {
    // The same shape CanvasManager.restore() reads from a save's `tickersSteps`
    TickersManagerStatic._currentTickersSequence.set(
        alias,
        new Map([
            [
                key,
                {
                    currentStepNumber: 0,
                    steps: [
                        { ticker: TICKER_ID, args: { name: "first" }, duration: 0.1 },
                        { ticker: TICKER_ID, args: { name: "second" }, duration: 0.1 },
                    ],
                },
            ],
        ]),
    );
    runTickersSequence(alias, key);
}

function runningTickers() {
    return Array.from(TickersManagerStatic._currentTickers.values()).map(
        (info) => info.ticker as unknown as SequenceStepTicker,
    );
}

describe("ticker sequences restored from a save", () => {
    afterEach(() => {
        tickers.removeAll();
        TickersManagerStatic._currentTickersSequence.clear();
        vi.useRealTimers();
    });

    test("tickers.addSequence is not part of the public API anymore", () => {
        expect(tickers).not.toHaveProperty("addSequence");
    });

    test("a restored sequence runs its steps one after the other and is exported", async () => {
        vi.useFakeTimers();
        restoreSequence("alien", "seq");

        let running = runningTickers();
        expect(running).toHaveLength(1);
        expect(running[0].args).toEqual({ name: "first" });
        expect(running[0].canvasElementAliases).toEqual(["alien"]);
        expect(running[0].start).toHaveBeenCalledOnce();
        expect(tickers.currentTickersSteps.get("alien")?.has("seq")).toBe(true);
        expect(TickersManagerStatic.currentTickersSequence()).toMatchObject({
            alien: { seq: { currentStepNumber: 0 } },
        });

        await vi.advanceTimersByTimeAsync(100);

        running = runningTickers();
        expect(running.some((ticker) => ticker.args.name === "second")).toBe(true);
        expect(tickers.currentTickersSteps.get("alien")?.get("seq")?.currentStepNumber).toBe(1);

        await vi.advanceTimersByTimeAsync(100);

        expect(tickers.currentTickersSteps.get("alien")?.has("seq")).toBe(false);
    });

    test("tickers.forceCompletion completes every step of a restored sequence", async () => {
        restoreSequence("alien", "seq");

        const completeCalls: string[] = [];
        const original = RegisteredTickers.getInstance;
        const spy = vi.spyOn(RegisteredTickers, "getInstance").mockImplementation((...args) => {
            const ticker = original(...(args as Parameters<typeof original>));
            (ticker as any)?.complete.mockImplementation(() => {
                completeCalls.push((ticker as any).args.name);
            });
            return ticker;
        });

        await tickers.forceCompletion("seq", "alien");

        expect(completeCalls.sort()).toEqual(["first", "second"]);
        spy.mockRestore();
    });
});
