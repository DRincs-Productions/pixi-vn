import { beforeAll, expect, test, vi } from "vitest";
import {
    createExportableElement,
    Game,
    type GameState,
    type GameStepStateData,
    narration,
    newLabel,
    stepHistory,
} from "../src";

// In a game this field is declared through module augmentation of `GameState`.
type WithExternalData = { externalData?: { counter: number } };

// State kept outside Pixi'VN's modules, as an external library would.
let external: { counter: number } = { counter: 0 };

const externalLabel = newLabel("externalStateStepsLabel", [
    () => {
        external.counter = 1;
        narration.dialogue = "one";
    },
    () => {
        external.counter = 2;
        narration.dialogue = "two";
    },
    () => {
        external.counter = 3;
        narration.dialogue = "three";
    },
    () => {
        narration.dialogue = "end";
    },
]);

beforeAll(async () => {
    // Install the real Game.init step state functions (tests/setup.ts mirrors them by hand).
    await Game.init();
});

function registerExternalHooks() {
    const exportHandler = (state: GameState | GameStepStateData) => {
        (state as WithExternalData).externalData = createExportableElement(external);
    };
    const restoreHandler = (state: GameState | GameStepStateData) => {
        const data = (state as WithExternalData).externalData;
        external = createExportableElement(data ?? { counter: 0 });
    };
    // The same handlers serve both the saves and the go-back history.
    const disposers = [
        Game.addOnExportGameState(exportHandler),
        Game.addOnRestoreGameState(restoreHandler),
        Game.addOnExportGameStepState(exportHandler),
        Game.addOnRestoreGameStepState(restoreHandler),
    ];
    return () => {
        for (const dispose of disposers) {
            dispose();
        }
    };
}

test("step state hooks: going back restores state kept outside Pixi'VN", async () => {
    const dispose = registerExternalHooks();
    try {
        Game.clear();
        external = { counter: 0 };
        await narration.call(externalLabel, {});
        expect(external.counter).toBe(1);
        await narration.continue({});
        expect(external.counter).toBe(2);
        await narration.continue({});
        expect(external.counter).toBe(3);

        await stepHistory.back({});
        expect(narration.dialogue?.text).toBe("two");
        expect(external.counter).toBe(2);
        await stepHistory.back({});
        expect(narration.dialogue?.text).toBe("one");
        expect(external.counter).toBe(1);

        // Forward again, then back again: the values follow the narration.
        await narration.continue({});
        expect(external.counter).toBe(2);
        await stepHistory.back({});
        expect(external.counter).toBe(1);
    } finally {
        dispose();
    }
});

test("save and step state hooks: the data is saved and going back works after loading", async () => {
    const dispose = registerExternalHooks();
    try {
        Game.clear();
        external = { counter: 0 };
        await narration.call(externalLabel, {});
        await narration.continue({});
        await narration.continue({});
        const save = await Game.exportGameState();
        expect((save as WithExternalData).externalData).toEqual({ counter: 3 });

        Game.clear();
        external = { counter: 99 };
        await Game.restoreGameState(save);
        expect(external.counter).toBe(3);
        await stepHistory.back({});
        expect(external.counter).toBe(2);
    } finally {
        dispose();
    }
});

test("save state hooks do not run on steps", async () => {
    const exportHandler = vi.fn();
    const restoreHandler = vi.fn();
    const restoreAfterHandler = vi.fn();
    Game.addOnExportGameState(exportHandler);
    Game.addOnRestoreGameState(restoreHandler);
    Game.addOnRestoreGameState(restoreAfterHandler, { timing: "after" });
    try {
        Game.clear();
        await narration.call(externalLabel, {});
        await narration.continue({});
        await stepHistory.back({});
        expect(exportHandler).not.toHaveBeenCalled();
        expect(restoreHandler).not.toHaveBeenCalled();
        expect(restoreAfterHandler).not.toHaveBeenCalled();
    } finally {
        Game.removeOnExportGameState(exportHandler);
        Game.removeOnRestoreGameState(restoreHandler);
        Game.removeOnRestoreGameState(restoreAfterHandler);
    }
});

test("addOnRestoreGameStepState timing: before runs before storage is restored, after once navigation is done", async () => {
    const calls: string[] = [];
    const before = () => {
        calls.push("before");
    };
    const after = () => {
        calls.push("after");
    };
    Game.addOnRestoreGameStepState(before);
    Game.addOnRestoreGameStepState(after, { timing: "after" });
    try {
        Game.clear();
        await narration.call(externalLabel, {});
        await narration.continue({});
        calls.length = 0;
        await stepHistory.back({});
        expect(calls).toEqual(["before", "after"]);
    } finally {
        Game.removeOnRestoreGameStepState(before);
        Game.removeOnRestoreGameStepState(after);
    }
});

test("step state hooks: the returned function and removeOn... unregister them", async () => {
    const exportHandler = vi.fn();
    const restoreHandler = vi.fn();
    const disposeExport = Game.addOnExportGameStepState(exportHandler);
    Game.addOnRestoreGameStepState(restoreHandler);
    disposeExport();
    Game.removeOnRestoreGameStepState(restoreHandler);
    Game.clear();
    await narration.call(externalLabel, {});
    await narration.continue({});
    await stepHistory.back({});
    expect(exportHandler).not.toHaveBeenCalled();
    expect(restoreHandler).not.toHaveBeenCalled();
});
