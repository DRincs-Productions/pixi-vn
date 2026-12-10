import { afterEach, describe, expect, test, vi } from "vitest";
import CanvasManager from "../src/canvas/CanvasManager";
import CanvasManagerStatic from "../src/canvas/CanvasManagerStatic";
import { tickers, TickersManagerStatic } from "../src/tickers";

function createTicker(paused = false) {
    let pausedValue = paused;
    return {
        alias: "test",
        id: crypto.randomUUID(),
        args: {},
        canvasElementAliases: [],
        complete: vi.fn(),
        stop: vi.fn(),
        start: vi.fn(),
        pause: vi.fn(() => {
            pausedValue = true;
        }),
        play: vi.fn(() => {
            pausedValue = false;
        }),
        get paused() {
            return pausedValue;
        },
    };
}

function createGameLayer(renderable = true) {
    return {
        renderable,
        label: "game-layer",
        children: [],
        getChildIndex: vi.fn(() => 0),
        width: 0,
        height: 0,
        isRenderGroup: false,
        blendMode: "normal",
        tint: 0xffffff,
        alpha: 1,
        angle: 0,
        rotation: 0,
        scale: { x: 1, y: 1 },
        pivot: { x: 0, y: 0 },
        position: { x: 0, y: 0 },
        skew: { x: 0, y: 0 },
        visible: true,
        x: 0,
        y: 0,
        boundsArea: undefined,
        cursor: "default",
        eventMode: "auto",
        interactive: false,
        interactiveChildren: true,
        hitArea: undefined,
        onEventsHandlers: {},
        parent: undefined,
    };
}

describe("CanvasManager gameLayer render controls", () => {
    afterEach(() => {
        TickersManagerStatic._currentTickers.clear();
        vi.restoreAllMocks();
    });

    test("pause/resume pause and resume only active tickers", () => {
        const manager = new CanvasManager();
        const gameLayer = { renderable: true };
        vi.spyOn(CanvasManagerStatic, "gameLayer", "get").mockReturnValue(gameLayer as any);

        const activeTicker = createTicker(false);
        const alreadyPausedTicker = createTicker(true);
        TickersManagerStatic._currentTickers.set("active", { ticker: activeTicker } as any);
        TickersManagerStatic._currentTickers.set("paused", { ticker: alreadyPausedTicker } as any);

        manager.pause();
        expect(gameLayer.renderable).toBe(false);
        expect(activeTicker.pause).toHaveBeenCalledTimes(1);
        expect(alreadyPausedTicker.pause).not.toHaveBeenCalled();

        manager.resume();
        expect(gameLayer.renderable).toBe(true);
        expect(activeTicker.play).toHaveBeenCalledTimes(1);
        expect(alreadyPausedTicker.play).not.toHaveBeenCalled();
    });

    test("export saves the tickers paused by pause() as running and re-pauses them", () => {
        const manager = new CanvasManager();
        const gameLayer = createGameLayer(true);
        vi.spyOn(CanvasManagerStatic, "gameLayer", "get").mockReturnValue(gameLayer as any);
        const ticker = createTicker();
        TickersManagerStatic._currentTickers.set("active", { ticker } as any);
        manager.pause();

        let pausedDuringExport: boolean | undefined;
        vi.spyOn(TickersManagerStatic, "currentTickersWithoutCreatedBySteps").mockImplementation(() => {
            pausedDuringExport = ticker.paused;
            return {};
        });
        // Animations and videos save their requested state: export doesn't resume/re-pause them
        const resumeSpy = vi.spyOn(manager, "resume");
        const pauseSpy = vi.spyOn(manager, "pause");

        manager.export();

        expect(pausedDuringExport).toBe(false);
        expect(ticker.paused).toBe(true);
        expect(gameLayer.renderable).toBe(false);
        expect(resumeSpy).not.toHaveBeenCalled();
        expect(pauseSpy).not.toHaveBeenCalled();

        manager.resume();
        expect(ticker.paused).toBe(false);
    });

    test("extractImage renders only for extraction and pauses again immediately", async () => {
        const manager = new CanvasManager();
        const gameLayer = createGameLayer(false);
        vi.spyOn(CanvasManagerStatic, "gameLayer", "get").mockReturnValue(gameLayer as any);

        let resolveImage: ((value: { src: string }) => void) | undefined;
        const imagePromise = new Promise<{ src: string }>((resolve) => {
            resolveImage = resolve;
        });

        vi.spyOn(manager, "app", "get").mockReturnValue({
            stage: {},
            renderer: {
                extract: {
                    image: vi.fn(() => {
                        expect(gameLayer.renderable).toBe(true);
                        return imagePromise as Promise<HTMLImageElement>;
                    }),
                },
            },
        } as any);

        const extractedImagePromise = manager.extractImage();
        expect(gameLayer.renderable).toBe(false);

        resolveImage?.({ src: "data:image/png;base64,abc" });
        await expect(extractedImagePromise).resolves.toBe("data:image/png;base64,abc");
        expect(gameLayer.renderable).toBe(false);
    });
});

describe("tickers namespace", () => {
    afterEach(() => {
        TickersManagerStatic._currentTickers.clear();
        TickersManagerStatic._currentTickersSequence.clear();
        vi.restoreAllMocks();
    });

    test("tickers.currentTickers exposes the same map as TickersManagerStatic._currentTickers", () => {
        expect(tickers.currentTickers).toBe(TickersManagerStatic._currentTickers);
    });

    test("tickers.currentTickersSteps exposes the same map as TickersManagerStatic._currentTickersSequence", () => {
        expect(tickers.currentTickersSteps).toBe(TickersManagerStatic._currentTickersSequence);
    });

    test("tickers.find returns the ticker registered under the given id", () => {
        const ticker = createTicker();
        TickersManagerStatic._currentTickers.set("t1", { ticker } as any);
        expect(tickers.find("t1")).toBe(ticker);
        expect(tickers.find("missing")).toBeUndefined();
    });

    test("tickers.remove stops and removes the ticker", () => {
        const ticker = createTicker();
        TickersManagerStatic._currentTickers.set("t1", { ticker } as any);
        tickers.remove("t1");
        expect(ticker.stop).toHaveBeenCalledOnce();
        expect(TickersManagerStatic._currentTickers.has("t1")).toBe(false);
    });

    test("tickers.removeAll clears every running ticker", () => {
        TickersManagerStatic._currentTickers.set("t1", { ticker: createTicker() } as any);
        TickersManagerStatic._currentTickers.set("t2", { ticker: createTicker() } as any);
        tickers.removeAll();
        expect(TickersManagerStatic._currentTickers.size).toBe(0);
    });

    test("tickers.pause and tickers.resume by canvas alias", () => {
        const ticker = createTicker(false);
        (ticker as any).canvasElementAliases = ["alien"];
        (ticker as any).alias = "RotateTicker";
        TickersManagerStatic._currentTickers.set("t1", { ticker } as any);

        const pausedIds = tickers.pause({ canvasAlias: "alien" });
        expect(pausedIds).toEqual(["t1"]);
        expect(ticker.pause).toHaveBeenCalledOnce();

        tickers.resume({ canvasAlias: "alien" });
        expect(ticker.play).toHaveBeenCalledOnce();
    });

    test("tickers.isPaused reports the paused state by ticker id or by canvas alias", () => {
        expect(tickers.isPaused("alien")).toBe(false);
        const ticker = createTicker(false);
        (ticker as any).canvasElementAliases = ["alien"];
        (ticker as any).alias = "RotateTicker";
        TickersManagerStatic._currentTickers.set("t1", { ticker } as any);
        expect(tickers.isPaused("alien", "t1")).toBe(false);
        expect(tickers.isPaused("alien")).toBe(false);

        ticker.pause();
        expect(tickers.isPaused("ignored", "t1")).toBe(true);
        expect(tickers.isPaused("alien")).toBe(true);
        expect(tickers.isPaused("other")).toBe(false);
        expect(tickers.isPaused("alien", "missing")).toBe(false);
    });

    test("tickers.transfer removes the old alias from a ticker's canvasElementAliases in 'move' mode", () => {
        const ticker = createTicker(false);
        (ticker as any).canvasElementAliases = ["old"];
        (ticker as any).alias = "RotateTicker";
        (ticker as any).args = {};
        TickersManagerStatic._currentTickers.set("t1", { ticker } as any);

        tickers.transfer("old", "new", "move");

        expect(ticker.canvasElementAliases).toEqual([]);
    });

    test("tickers.addSequence was removed in v1.10.0", () => {
        expect(tickers).not.toHaveProperty("addSequence");
    });
});

describe("CanvasManager deprecated members (removed in v1.10.0)", () => {
    test.each([
        "gameLayer",
        "tickers",
        "currentTickers",
        "currentTickersSteps",
        "findTicker",
        "addTicker",
        "addTickersSequence",
        "onTickerComplete",
        "unlinkComponentFromTicker",
        "removeAllTickers",
        "removeTicker",
        "pauseTicker",
        "resumeTicker",
        "isTickerPaused",
        "transferTickers",
        "completeTickerOnStepEnd",
        "forceCompletionOfTicker",
        "addLayer",
        "getLayer",
        "removeLayer",
        "addHtmlLayer",
        "removeHtmlLayer",
        "getHtmlLayer",
    ])("canvas.%s is no longer available", (name) => {
        expect(name in new CanvasManager()).toBe(false);
    });

    test("the layers and htmlLayers namespaces are still available", () => {
        const manager = new CanvasManager();
        expect(typeof manager.layers.add).toBe("function");
        expect(typeof manager.layers.get).toBe("function");
        expect(typeof manager.layers.remove).toBe("function");
        expect(typeof manager.htmlLayers.add).toBe("function");
        expect(typeof manager.htmlLayers.get).toBe("function");
        expect(typeof manager.htmlLayers.remove).toBe("function");
    });
});
