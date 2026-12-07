import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
    CharacterBaseModel,
    Game,
    type GameState,
    migrateGameState,
    narration,
    NarrationManagerStatic,
    newLabel,
    PixiError,
    RegisteredCharacters,
    RegisteredLabels,
    stepHistory,
    storage,
} from "../src";
import Container from "../src/canvas/components/Container";
import CanvasManager from "../src/canvas/CanvasManager";
import CanvasManagerStatic from "../src/canvas/CanvasManagerStatic";

let removeErrorHandler: (() => void) | undefined;

beforeEach(() => {
    Game.clear();
    stepHistory.goBackMode = "step";
    RegisteredLabels.clear();
    RegisteredCharacters.clear();
});

afterEach(() => {
    removeErrorHandler?.();
    removeErrorHandler = undefined;
    vi.restoreAllMocks();
});

/** Character id of a dialogue: narration getters resolve registered characters to their model. */
function characterId(dialogue?: { character?: unknown }) {
    const character = dialogue?.character as { id: string } | string | undefined;
    return typeof character === "string" ? character : character?.id;
}

function captureErrors() {
    const handler = vi.fn();
    removeErrorHandler = Game.addOnError(handler);
    return handler;
}

/* Missing canvas components and tickers */

test("a container child whose component no longer exists is skipped and reported", async () => {
    const original = new Container();
    original.addChild(new Container());
    original.addChild(new Container());
    const memory = original.memory;
    memory.elements[1] = { ...memory.elements[1], pixivnId: "RemovedComponent" };
    const errors = captureErrors();

    const restored = new Container();
    await restored.setMemory(memory);

    expect(restored.children).toHaveLength(1);
    expect(errors).toHaveBeenCalledOnce();
    const error = errors.mock.calls[0][0];
    expect(error).toBeInstanceOf(PixiError);
    expect(error.code).toBe("unregistered_element");
    expect(error.canvasElementInfo?.pixivnId).toBe("RemovedComponent");
});

test("canvas.restore skips a missing component and a missing ticker, restoring the rest", async () => {
    const manager = new CanvasManager();
    const container = new Container();
    const errors = captureErrors();
    const added: string[] = [];
    vi.spyOn(manager, "clear").mockImplementation(() => {});
    vi.spyOn(CanvasManagerStatic, "gameLayer", "get").mockReturnValue(new Container() as any);
    vi.spyOn(manager, "add").mockImplementation((alias: string) => {
        added.push(alias);
    });

    await manager.restore({
        elements: {
            kept: container.memory,
            removed: { ...container.memory, pixivnId: "RemovedComponent" },
        },
        elementAliasesOrder: ["kept", "removed"],
        stage: {},
        tickers: {
            t1: { id: "RemovedTicker", args: {}, canvasElementAliases: ["kept"] },
        },
        tickersSteps: {},
        tickersToCompleteOnStepEnd: { tikersIds: [], stepAlias: [] },
    } as any);

    expect(added).toEqual(["kept"]);
    const codes = errors.mock.calls.map(([error]) => (error as PixiError).code);
    expect(codes).toEqual(["unregistered_element", "unregistered_element"]);
    expect(errors.mock.calls.map(([error]) => (error as PixiError).message).join(" ")).toContain(
        "RemovedTicker",
    );
});

/* migrateGameState */

const s0 = () => {
    narration.dialogue = { character: "mc", text: "s0" };
};
const s1 = () => {
    narration.dialogue = { character: "mc@happy", text: "s1" };
    storage.set("flag_s1", true);
};
const s2 = () => {
    narration.dialogue = { character: "mc", text: "s2" };
};

async function playOldVersion(): Promise<GameState> {
    const mc = new CharacterBaseModel("mc", { name: "Mc" });
    RegisteredCharacters.add(mc);
    newLabel("old_intro", [s0, s1, s2]);
    await narration.call("old_intro", {});
    mc.name = "Renamed by the player";
    await narration.continue({});
    await narration.continue({});
    return structuredClone(await Game.exportGameState());
}

async function loadNewVersion(save: GameState) {
    Game.clear();
    RegisteredLabels.clear();
    RegisteredCharacters.clear();
    RegisteredCharacters.add(new CharacterBaseModel("liam", { name: "Liam" }));
    newLabel("intro", [s0, s1, s2]);
    const remove = Game.addOnRestoreGameState((data) =>
        migrateGameState(data, { labels: { old_intro: "intro" }, characters: { mc: "liam" } }),
    );
    try {
        await Game.restoreGameState(structuredClone(save));
    } finally {
        remove();
    }
}

test("renamed label and character ids are migrated in the current state", async () => {
    const save = await playOldVersion();
    const errors = captureErrors();

    await loadNewVersion(save);

    expect(errors).not.toHaveBeenCalled();
    expect(narration.labels.opened).toMatchObject([{ label: "intro", currentStepIndex: 2 }]);
    expect(characterId(narration.dialogue)).toBe("liam");
    expect(narration.dialogue?.text).toBe("s2");
    expect(RegisteredCharacters.get("liam")?.name).toBe("Renamed by the player");
    expect(Object.keys(NarrationManagerStatic.allOpenedLabels)).toEqual(["intro"]);
});

test("renamed ids are migrated in the go-back history too", async () => {
    const save = await playOldVersion();

    await loadNewVersion(save);
    expect(stepHistory.narrativeHistory.map((item) => characterId(item.dialogue))).toEqual([
        "liam",
        "liam@happy",
        "liam",
    ]);

    await stepHistory.back({});
    expect(narration.labels.opened).toMatchObject([{ label: "intro", currentStepIndex: 1 }]);
    expect(characterId(narration.dialogue)).toBe("liam@happy");
    expect(narration.dialogue?.text).toBe("s1");
    expect(storage.get("flag_s1")).toBe(true);

    await stepHistory.back({});
    expect(characterId(narration.dialogue)).toBe("liam");
    expect(narration.dialogue?.text).toBe("s0");
    expect(storage.get("flag_s1")).toBeUndefined();
    expect(Object.keys(NarrationManagerStatic.allOpenedLabels)).toEqual(["intro"]);
});

test("transformStepState migrates custom data in every saved step", async () => {
    const save = await playOldVersion();
    migrateGameState(save, {
        transformStepState: (state) => {
            const flag = state.storage.main.find(
                (item: { key: string }) => item.key === "storage:flag_s1",
            );
            if (flag) {
                flag.key = "storage:flag_step1";
            }
        },
    });
    Game.clear();
    RegisteredLabels.clear();
    newLabel("old_intro", [s0, s1, s2]);

    await Game.restoreGameState(save);
    expect(storage.get("flag_step1")).toBe(true);
    expect(storage.get("flag_s1")).toBeUndefined();
    await stepHistory.back({});
    expect(storage.get("flag_step1")).toBe(true);
    await stepHistory.back({});
    expect(storage.get("flag_step1")).toBeUndefined();
});

test("canvas component, ticker and filter ids are renamed, nested containers included", () => {
    const save = {
        stepData: { openedLabels: [], stepCounter: 0 },
        storageData: { main: [], tempDeadlines: [] },
        soundData: {},
        path: "/",
        historyData: { stepsHistory: [], originalStepData: undefined },
        canvasData: {
            elements: {
                a: {
                    pixivnId: "OldBox",
                    pixivnFilters: [{ filterId: "OldGlow", args: [] }],
                    elements: [{ pixivnId: "OldBox", elements: [] }],
                },
            },
            stage: { pixivnFilters: [{ filterId: "OldGlow", args: [] }] },
            tickers: { t1: { id: "OldSpin", args: {}, canvasElementAliases: ["a"] } },
            tickersSteps: { a: { seq: { currentStepNumber: 0, steps: [{ ticker: "OldSpin", args: {} }] } } },
            elementAliasesOrder: ["a"],
            tickersToCompleteOnStepEnd: { tikersIds: [], stepAlias: [] },
        },
    } as unknown as GameState;

    migrateGameState(save, {
        canvasComponents: { OldBox: "Box" },
        tickers: { OldSpin: "Spin" },
        filters: { OldGlow: "Glow" },
    });

    const canvas = save.canvasData as any;
    expect(canvas.elements.a.pixivnId).toBe("Box");
    expect(canvas.elements.a.elements[0].pixivnId).toBe("Box");
    expect(canvas.elements.a.pixivnFilters[0].filterId).toBe("Glow");
    expect(canvas.stage.pixivnFilters[0].filterId).toBe("Glow");
    expect(canvas.tickers.t1.id).toBe("Spin");
    expect(canvas.tickersSteps.a.seq.steps[0].ticker).toBe("Spin");
});
