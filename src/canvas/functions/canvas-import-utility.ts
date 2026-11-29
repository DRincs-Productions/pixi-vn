import { GameUnifier, PixiError } from "@drincs/pixi-vn/core";
import type CanvasBaseItem from "../classes/CanvasBaseItem";
import { default as RegisteredCanvasComponents } from "../decorators/canvas-element-decorator";
import type CanvasBaseItemMemory from "../interfaces/memory/CanvasBaseItemMemory";

/**
 * Import a Canvas element from a memory object
 * @param memory Memory object of the canvas
 * @returns Canvas element
 * @throws {PixiError} when the canvas element identified by `memory.pixivnId` is not registered.
 */
export async function importCanvasElement<
    M extends CanvasBaseItemMemory,
    T extends CanvasBaseItem<M>,
>(memory: M): Promise<T> {
    const element = await RegisteredCanvasComponents.getInstance<M, T>(memory.pixivnId, memory);
    if (!element) {
        throw new PixiError(
            "unregistered_element",
            `The element ${memory.pixivnId} could not be created`,
            "canvas",
            memory,
        );
    }

    return element;
}

/**
 * Like {@link importCanvasElement}, but an element that can't be created (e.g. a save made with a
 * component that a later version of the game removed or renamed) is skipped instead of aborting
 * the whole import: the error is passed to the `Game.addOnError` handlers.
 * @param memory Memory object of the canvas element
 * @returns The canvas element, or `undefined` if it could not be created.
 */
export async function importCanvasElementOrReport<
    M extends CanvasBaseItemMemory,
    T extends CanvasBaseItem<M>,
>(memory: M): Promise<T | undefined> {
    try {
        return await importCanvasElement<M, T>(memory);
    } catch (error) {
        await GameUnifier.runOnError(error, {});
        return undefined;
    }
}
