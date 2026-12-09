import { expect, test, vi } from "vitest";
import { Game, type GameState, narration, newLabel, storage } from "../src";

const onClearLabel = newLabel("onClearTestLabel", [
    () => {
        narration.dialogue = "on clear test";
    },
]);

test("Game.addOnClear: handlers run after the built-in modules are cleared, in registration order", () => {
    const order: string[] = [];
    let storageValueSeen: unknown = "not-called";
    const first = () => {
        storageValueSeen = storage.get("onClearKey");
        order.push("first");
    };
    const second = () => {
        order.push("second");
    };
    Game.addOnClear(first);
    Game.addOnClear(second);
    try {
        storage.set("onClearKey", 42);
        Game.clear();
        expect(order).toEqual(["first", "second"]);
        expect(storageValueSeen).toBeUndefined();
    } finally {
        Game.removeOnClear(first);
        Game.removeOnClear(second);
    }
});

test("Game.addOnClear: Game.start runs the handlers before the first step", async () => {
    const calls: string[] = [];
    const handler = () => {
        calls.push(`clear:${narration.dialogue === undefined}`);
    };
    Game.addOnClear(handler);
    try {
        await Game.start(onClearLabel, {});
        expect(calls).toEqual(["clear:true"]);
        expect(narration.dialogue?.text).toBe("on clear test");
    } finally {
        Game.removeOnClear(handler);
    }
});

test("Game.addOnClear: Game.restoreGameState does not run the handlers", async () => {
    const handler = vi.fn();
    Game.clear();
    const save: GameState = await Game.exportGameState();
    Game.addOnClear(handler);
    try {
        await Game.restoreGameState(save);
        expect(handler).not.toHaveBeenCalled();
    } finally {
        Game.removeOnClear(handler);
    }
});

test("Game.addOnClear: the returned disposer and removeOnClear unregister only that handler", () => {
    const kept = vi.fn();
    const disposed = vi.fn();
    const removed = vi.fn();
    Game.addOnClear(kept);
    const dispose = Game.addOnClear(disposed);
    Game.addOnClear(removed);
    try {
        dispose();
        Game.removeOnClear(removed);
        Game.clear();
        expect(kept).toHaveBeenCalledTimes(1);
        expect(disposed).not.toHaveBeenCalled();
        expect(removed).not.toHaveBeenCalled();
    } finally {
        Game.removeOnClear(kept);
    }
});

test("Game.addOnClear: (un)registrations made by a handler don't affect the current run", () => {
    const late = vi.fn();
    const removedByFirst = vi.fn();
    const first = () => {
        Game.addOnClear(late);
        Game.removeOnClear(removedByFirst);
    };
    Game.addOnClear(first);
    Game.addOnClear(removedByFirst);
    try {
        Game.clear();
        expect(removedByFirst).toHaveBeenCalledTimes(1);
        expect(late).not.toHaveBeenCalled();
        Game.clear();
        expect(removedByFirst).toHaveBeenCalledTimes(1);
        expect(late).toHaveBeenCalledTimes(1);
    } finally {
        Game.removeOnClear(first);
        Game.removeOnClear(late);
        Game.removeOnClear(removedByFirst);
    }
});

test("Game.addOnClear: an error thrown by a handler propagates to the Game.clear caller", () => {
    const failing = () => {
        throw new Error("clear handler failed");
    };
    Game.addOnClear(failing);
    try {
        expect(() => Game.clear()).toThrow("clear handler failed");
    } finally {
        Game.removeOnClear(failing);
    }
});
