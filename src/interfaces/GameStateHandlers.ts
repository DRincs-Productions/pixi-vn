import type GameState from "./GameState";
import type GameStepStateData from "./GameStepStateData";

/**
 * Handler registered with `Game.addOnExportGameState`. It receives the complete save-state object
 * built by `Game.exportGameState` and can mutate it (e.g. add custom properties declared through
 * {@link GameState} module augmentation) before it is returned to the caller.
 */
export type OnExportGameStateHandler = (state: GameState) => void | Promise<void>;

/**
 * Handler registered with `Game.addOnRestoreGameState`. It receives the exact save-state object
 * passed to `Game.restoreGameState`, so an external library can read back the data it added
 * during export.
 */
export type OnRestoreGameStateHandler = (state: GameState) => void | Promise<void>;

/**
 * Handler registered with `Game.addOnExportGameStepState`. It receives the state of a step being
 * recorded in the go-back history and can add properties to it (declared through
 * {@link GameStepStateData} module augmentation), which are then rewound by `stepHistory.back`.
 */
export type OnExportGameStepStateHandler = (state: GameStepStateData) => void | Promise<void>;

/**
 * Handler registered with `Game.addOnRestoreGameStepState`. It receives the step state restored by
 * `stepHistory.back`, so an external library can read back the data it added during step export.
 */
export type OnRestoreGameStepStateHandler = (state: GameStepStateData) => void | Promise<void>;

/**
 * When a {@link OnRestoreGameStateHandler} runs relative to the built-in restoration:
 * - `"before"`: before any built-in module (history, narration, storage, canvas, sound) is restored.
 * - `"after"`: after every built-in module has been restored and navigation has completed.
 */
export type GameStateHookTiming = "before" | "after";

/**
 * Options for `Game.addOnRestoreGameState` and `Game.addOnRestoreGameStepState`.
 */
export interface OnRestoreGameStateOptions {
    /**
     * When the handler runs relative to the built-in restoration.
     * @default "before"
     */
    timing?: GameStateHookTiming;
}

/**
 * Handler registered with `Game.addOnClear`. It runs synchronously every time `Game.clear` resets
 * the game (including at the beginning of `Game.start`), after the built-in modules have been
 * cleared, so an external library can reset its own state too.
 */
export type OnClearHandler = () => void;
