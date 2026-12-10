export type {
    AnimationOptions,
    AnimationParameters,
    CanvasTimelineStep,
    DriverConfig,
    DriverMode,
    Keyframes,
    Segment,
    SegmentOptions,
    SegmentWithOptions,
    SequenceAnimation,
    SequenceLabel,
    SequenceOptions,
    SequenceStep,
    TimelineSegment,
    TimingOptions,
} from "@drincs/pixi-vn/animejs";
export * from "@drincs/pixi-vn/canvas";
export * from "@drincs/pixi-vn/characters";
export * from "@drincs/pixi-vn/core";
export * from "@drincs/pixi-vn/history";
export * from "@drincs/pixi-vn/narration";
export type {
    AllFederatedEventMap,
    ApplicationOptions,
    AssetsBundle,
    AssetsManifest,
    AssetSrc,
    FederatedEvent,
    LoadParserName,
    ResolvedAsset,
    ResolvedSrc,
    UnresolvedAsset,
} from "@drincs/pixi-vn/pixi.js";
export * from "@drincs/pixi-vn/sound";
export * from "@drincs/pixi-vn/storage";
export * from "@drincs/pixi-vn/tickers";
export * from "@drincs/pixi-vn/worker";
export * from "./classes";
export {
    CANVAS_APP_GAME_LAYER_ALIAS,
    PIXIVN_VERSION,
    SYSTEM_RESERVED_STORAGE_KEYS,
} from "./constants";
export type {
    GameTestingActions,
    GameTestingAPI,
    GameTestingErrorEntry,
    GameTestingState,
} from "./core/testing";
export * from "./interfaces";
export * from "./utils";

import { animejs, setAnimejsDriver, type DriverConfig } from "@drincs/pixi-vn/animejs";
import * as canvasUtils from "@drincs/pixi-vn/canvas";
import * as characterUtils from "@drincs/pixi-vn/characters";
import type { OnErrorHandler } from "@drincs/pixi-vn/core";
import { GameUnifier, PixiError } from "@drincs/pixi-vn/core";
import * as historyUtils from "@drincs/pixi-vn/history";
import * as narrationUtils from "@drincs/pixi-vn/narration";
import type { ApplicationOptions } from "@drincs/pixi-vn/pixi.js";
import * as soundUtils from "@drincs/pixi-vn/sound";
import * as storageUtils from "@drincs/pixi-vn/storage";
import { tickers } from "@drincs/pixi-vn/tickers";
import { GameWorkerManager } from "@drincs/pixi-vn/worker";
import type { GameStepState } from "@drincs/pixi-vn";
import type { Devtools } from "@pixi/devtools";
import { CANVAS_APP_GAME_LAYER_ALIAS, PIXIVN_VERSION } from "./constants";
import { createGameTesting } from "./core/testing";
import * as pixivninterface from "./interfaces";
import * as functions from "./utils";
import { asciiArtLog } from "./utils/easter-egg";
import { logger } from "./utils/log-utility";
import { getGamePath } from "./utils/path-utility";

asciiArtLog();

export namespace Game {
    /**
     * Initialize the Game and PixiJS Application and the interface div.
     * This method should be called before any other method.
     * @param element The html element where I will put the canvas. Example: document.body
     * @param width The width of the canvas
     * @param height The height of the canvas
     * @param options Equivalent to the options you can use when initializing a [PixiJS Application](https://pixijs.com/8.x/guides/components/application). Additionally, it supports the following options:
     * - `id`: The id of the canvas element.
     * - `navigate`: The route navigate function.
     * - `resizeMode`: The resize mode of the canvas.
     * @param devtoolsOptions Equivalent to the options you can use when initializing the [PixiJS Devtools](https://pixi-vn.com/start/canvas#use-pixijs-devtools-with-pixivn).
     * @example
     * ```ts
     * const body = document.body
     * if (!body) {
     *     throw new Error('body element not found')
     * }
     * await Game.initialize(body, {
     *     navigate: (path) => {
     *         // navigate to the path
     *     },
     *     width: 1920,
     *     height: 1080,
     *     backgroundColor: "#303030"
     *     resizeMode: "contain"
     * })
     * ```
     */
    export async function init(
        element: HTMLElement,
        options: Partial<ApplicationOptions> & {
            /**
             * The id of the canvas element. It will be used to create the canvas element and to reference it.
             * @default "pixi-vn-canvas"
             */
            id?: string;
            /**
             * The route navigate function.
             * You can set this function after the initialization using {@link GameUnifier.navigate}
             * @param path The path to navigate to.
             * @returns
             */
            navigate?: (path: string) => void | Promise<void>;
            /**
             * The resize mode of the canvas. Possible values are:
             * - `none`: No resizing.
             * - `contain`: The canvas will be resized to fit within the parent element while maintaining its aspect ratio. (default)
             * @default "contain"
             */
            resizeMode?: "contain" | "none";
            /**
             * Who advances the [Anime.js](https://animejs.com) engine behind `canvas.animate`, the transitions
             * and the effects: `"pixi"` (default, a PixiJS ticker), `"animejs"` (Anime.js's own loop) or
             * `"pixi-auto"` (a PixiJS ticker that runs only while an animation does). See `setAnimejsDriver`
             * from `@drincs/pixi-vn/animejs`.
             */
            animationDriver?: DriverConfig;
        },
        devtoolsOptions?: Devtools,
    ): Promise<void>;
    /**
     * Initialize only the GameUnifier, and not the PixiJS Application and the interface div.
     * This method can be used if you want to use only the GameUnifier features, such as save/load game,
     * without initializing the canvas.
     */
    export async function init(): Promise<void>;
    export async function init(
        element?: HTMLElement,
        options?: Partial<ApplicationOptions> & {
            id?: string;
            navigate?: (path: string) => void | Promise<void>;
            resizeMode?: "contain" | "none";
            animationDriver?: DriverConfig;
        },
        devtoolsOptions?: Devtools,
    ): Promise<void> {
        if (options?.animationDriver) {
            setAnimejsDriver(options.animationDriver);
        }
        GameUnifier.init({
            navigate: options?.navigate,
            getCurrentGameStepState: async () => {
                // Canvas usage is optional - when Game.init() was never given a canvas element,
                // canvas.export() would throw (and log an error) on every single step just to be
                // caught here. Skip it entirely instead of relying on the throw/catch for control flow.
                const canvasData = canvasUtils.canvas.isInitialized
                    ? canvasUtils.canvas.export()
                    : {};
                const state: GameStepState = {
                    path: getGamePath(),
                    storage: await storageUtils.storage.export(),
                    canvas: canvasData,
                    sound: soundUtils.sound.export(),
                    labelIndex: narrationUtils.NarrationManagerStatic.currentLabelStepIndex || 0,
                    openedLabels: narrationUtils.narration.labels.opened,
                };
                await runOnExportGameStepState(state);
                return state;
            },
            restoreGameStepState: async (state, navigate) => {
                await runOnRestoreGameStepState(state, "before");
                historyUtils.HistoryManagerStatic._originalStepData = state;
                // Storage first: labels whose steps are generated from game state need it to
                // compute the step sha1s used to relocate steps moved by a game update.
                storageUtils.storage.restore(state.storage);
                narrationUtils.NarrationManagerStatic.openedLabels =
                    narrationUtils.NarrationManagerStatic.validateOpenedLabels(
                        state.openedLabels,
                    ).openedLabels;
                try {
                    if (canvasUtils.canvas.isInitialized) {
                        await canvasUtils.canvas.restore(state.canvas);
                    }
                    await soundUtils.sound.restore(state.sound);
                } catch (e) {
                    logger.error("Error restoring game step state:", e);
                }
                await navigate(state.path);
                await runOnRestoreGameStepState(state, "after");
            },
            // narration
            getStepCounter: () => narrationUtils.narration.stepCounter,
            setStepCounter: (value) => {
                narrationUtils.NarrationManagerStatic._stepCounter = value;
            },
            getOpenedLabels: () => narrationUtils.narration.labels.opened.length,
            addHistoryItem: (historyInfo, options) => {
                return historyUtils.stepHistory.add(historyInfo, options);
            },
            getCharacter: (id: string) => {
                return characterUtils.RegisteredCharacters.get(id);
            },
            processNavigationRequests: (
                navigationRequestsCount: number,
                props: narrationUtils.StepLabelPropsType<any>,
            ) => {
                let newValue = navigationRequestsCount;
                let result: Promise<void | narrationUtils.StepLabelResultType> = Promise.resolve();
                if (navigationRequestsCount > 0) {
                    newValue--;
                    result = narrationUtils.narration.continue(props);
                } else if (navigationRequestsCount < 0) {
                    newValue = 0;
                    result = historyUtils.stepHistory.back(props, {
                        steps: navigationRequestsCount * -1,
                    });
                }
                return { newValue, result };
            },
            // animate function
            animate: (components, keyframes, options, priority) => {
                return animejs.animate(components, keyframes, options, priority);
            },
            timeline: (steps, options, priority) => {
                return animejs.playTimeline(steps, options, priority);
            },
            animateFilter: (
                components,
                filter,
                keyframes,
                options,
                priority,
                apply,
                cleanup,
                valueRef,
            ) => {
                return animejs.animateFilter(
                    components,
                    filter,
                    keyframes,
                    options,
                    priority,
                    apply,
                    cleanup,
                    // Only the canvas transitions create a `valueRef`, always with their own config.
                    valueRef as Parameters<typeof animejs.animateFilter>[7],
                );
            },
            removeCanvasComponent: (alias) => {
                if (canvasUtils.canvas.isInitialized) {
                    canvasUtils.canvas.remove(alias);
                }
            },
            canvasComponentExists: (alias) => {
                return canvasUtils.canvas.isInitialized
                    ? canvasUtils.canvas.find(alias) !== undefined
                    : false;
            },
            // storage
            getVariable: (prefix, key) => storageUtils.StorageRegistry.getVariable(prefix, key),
            setVariable: (prefix, key, value) =>
                storageUtils.StorageRegistry.setVariable(prefix, key, value),
            removeVariable: (prefix, key) =>
                storageUtils.StorageRegistry.removeVariable(prefix, key),
            getFlag: (key) => storageUtils.storage.flags.get(key),
            setFlag: (name, value) => storageUtils.storage.flags.set(name, value),
            onLabelClosing: (openedLabelsNumber) =>
                storageUtils.StorageRegistry.clearOldTempVariables(openedLabelsNumber),
        });
        if (!element || !options) {
            logger.warn(
                "The canvas element or options are not defined. The canvas will not be initialized.",
            );
            return;
        }
        return await canvasUtils.canvas.init(element, options, devtoolsOptions);
    }

    // Plain module-level array, like the save-state hook registries below.
    const onClearHandlers: pixivninterface.OnClearHandler[] = [];

    /**
     * Clear all game data. This function is used to reset the game.
     * It is also called at the beginning of {@link start}. Handlers registered with
     * {@link addOnClear} run after the built-in modules have been cleared.
     */
    export function clear() {
        storageUtils.storage.clear();
        if (canvasUtils.canvas.isInitialized) {
            canvasUtils.canvas.clear();
        }
        soundUtils.sound.clear();
        narrationUtils.narration.clear();
        historyUtils.stepHistory.clear();
        // Snapshot so (un)registrations made by a handler don't affect the current run.
        for (const handler of onClearHandlers.slice()) {
            handler();
        }
    }

    /**
     * Register a handler that runs every time {@link clear} resets the game, including when a new
     * game begins with {@link start}. Use it to reset state that your game or an external library
     * keeps outside Pixi'VN's modules. Handlers are synchronous and run in registration order,
     * after the built-in modules have been cleared; an error thrown by a handler is propagated to
     * the {@link clear} caller.
     *
     * {@link restoreGameState} does not call {@link clear}: reset or replace that state in an
     * {@link addOnRestoreGameState} handler.
     * @param handler The handler to register.
     * @returns A function that removes the handler (same as {@link removeOnClear}).
     * @example
     * ```ts
     * Game.addOnClear(() => {
     *     myLibrary.reset();
     * });
     * ```
     */
    export function addOnClear(handler: pixivninterface.OnClearHandler) {
        onClearHandlers.push(handler);
        return () => removeOnClear(handler);
    }

    /**
     * Remove a handler previously registered with {@link addOnClear}. Other handlers stay
     * registered.
     * @param handler The handler to remove.
     */
    export function removeOnClear(handler: pixivninterface.OnClearHandler) {
        for (let i = onClearHandlers.length - 1; i >= 0; i--) {
            if (onClearHandlers[i] === handler) {
                onClearHandlers.splice(i, 1);
            }
        }
    }

    // Save-state hook registries. Plain module-level arrays (no dependency on Game.init() or on
    // any other module), so registering handlers before/without initialization is always safe.
    const onExportGameStateHandlers: pixivninterface.OnExportGameStateHandler[] = [];
    const onRestoreGameStateHandlers: {
        handler: pixivninterface.OnRestoreGameStateHandler;
        timing: pixivninterface.GameStateHookTiming;
    }[] = [];

    /**
     * Register a handler that runs every time {@link exportGameState} is called. It receives the
     * complete save-state object and can mutate it (add or update properties) before it is
     * returned. Handlers may be async; they are awaited sequentially in registration order, and
     * an error thrown by a handler is propagated to the {@link exportGameState} caller.
     *
     * Combine it with TypeScript module augmentation of the `GameState` interface to type
     * the custom properties.
     * @param handler The handler to register.
     * @returns A function that removes the handler (same as {@link removeOnExportGameState}).
     * @example
     * ```ts
     * declare module "@drincs/pixi-vn" {
     *     interface GameState {
     *         myLibraryData?: { score: number };
     *     }
     * }
     *
     * Game.addOnExportGameState(async (state) => {
     *     state.myLibraryData = { score: await getScore() };
     * });
     * ```
     */
    export function addOnExportGameState(handler: pixivninterface.OnExportGameStateHandler) {
        onExportGameStateHandlers.push(handler);
        return () => removeOnExportGameState(handler);
    }

    /**
     * Remove a handler previously registered with {@link addOnExportGameState}. Other handlers stay
     * registered.
     * @param handler The handler to remove.
     */
    export function removeOnExportGameState(handler: pixivninterface.OnExportGameStateHandler) {
        for (let i = onExportGameStateHandlers.length - 1; i >= 0; i--) {
            if (onExportGameStateHandlers[i] === handler) {
                onExportGameStateHandlers.splice(i, 1);
            }
        }
    }

    /**
     * Register a handler that runs every time {@link restoreGameState} is called. It receives the
     * exact save-state object passed to {@link restoreGameState}, so an external library can read
     * back the data it added through {@link addOnExportGameState}. Handlers may be async; handlers
     * with the same timing are awaited sequentially in registration order, and an error thrown by
     * a handler is propagated to the {@link restoreGameState} caller.
     * @param handler The handler to register.
     * @param options `timing`: `"before"` (default) runs the handler before any built-in module is
     * restored; `"after"` runs it once the built-in restoration and navigation have completed.
     * @returns A function that removes the handler (same as {@link removeOnRestoreGameState}).
     * @example
     * ```ts
     * Game.addOnRestoreGameState((state) => {
     *     myLibrary.load(state.myLibraryData);
     * });
     * Game.addOnRestoreGameState(
     *     (state) => {
     *         myLibrary.refreshUi();
     *     },
     *     { timing: "after" },
     * );
     * ```
     */
    export function addOnRestoreGameState(
        handler: pixivninterface.OnRestoreGameStateHandler,
        options: pixivninterface.OnRestoreGameStateOptions = {},
    ) {
        onRestoreGameStateHandlers.push({ handler, timing: options.timing ?? "before" });
        return () => removeOnRestoreGameState(handler);
    }

    /**
     * Remove a handler previously registered with {@link addOnRestoreGameState}, whatever its
     * timing. Other handlers stay registered.
     * @param handler The handler to remove.
     */
    export function removeOnRestoreGameState(handler: pixivninterface.OnRestoreGameStateHandler) {
        for (let i = onRestoreGameStateHandlers.length - 1; i >= 0; i--) {
            if (onRestoreGameStateHandlers[i].handler === handler) {
                onRestoreGameStateHandlers.splice(i, 1);
            }
        }
    }

    async function runOnRestoreGameState(
        data: pixivninterface.GameState,
        timing: pixivninterface.GameStateHookTiming,
    ) {
        // Snapshot so (un)registrations made by a handler don't affect the current run.
        for (const entry of onRestoreGameStateHandlers.slice()) {
            if (entry.timing === timing) {
                await entry.handler(data);
            }
        }
    }

    // Step-state hook registries: like the save-state ones, but run on the state of every step
    // recorded in (or restored from) the go-back history.
    const onExportGameStepStateHandlers: pixivninterface.OnExportGameStepStateHandler[] = [];
    const onRestoreGameStepStateHandlers: {
        handler: pixivninterface.OnRestoreGameStepStateHandler;
        timing: pixivninterface.GameStateHookTiming;
    }[] = [];

    /**
     * Register a handler that runs every time the state of a step is recorded in the go-back
     * history. It receives the step state and can add properties to it: they are then rewound by
     * `stepHistory.back` like the storage, and passed back to the handlers registered with
     * {@link addOnRestoreGameStepState}. Use it for state kept outside Pixi'VN's modules that must
     * follow the narration; to also save it, register an {@link addOnExportGameState} handler too.
     *
     * Write a copy of the data (e.g. with `createExportableElement`): step states are kept and
     * diffed by the history, so they must not share references with live data. Handlers may be
     * async and run in registration order.
     *
     * Combine it with TypeScript module augmentation of the `GameStepStateData` interface to type
     * the custom properties.
     * @param handler The handler to register.
     * @returns A function that removes the handler (same as {@link removeOnExportGameStepState}).
     * @example
     * ```ts
     * declare module "@drincs/pixi-vn" {
     *     interface GameStepStateData {
     *         myLibraryData?: { score: number };
     *     }
     * }
     *
     * Game.addOnExportGameStepState((state) => {
     *     state.myLibraryData = createExportableElement(myLibrary.getData());
     * });
     * ```
     */
    export function addOnExportGameStepState(
        handler: pixivninterface.OnExportGameStepStateHandler,
    ) {
        onExportGameStepStateHandlers.push(handler);
        return () => removeOnExportGameStepState(handler);
    }

    /**
     * Remove a handler previously registered with {@link addOnExportGameStepState}. Other handlers
     * stay registered.
     * @param handler The handler to remove.
     */
    export function removeOnExportGameStepState(
        handler: pixivninterface.OnExportGameStepStateHandler,
    ) {
        for (let i = onExportGameStepStateHandlers.length - 1; i >= 0; i--) {
            if (onExportGameStepStateHandlers[i] === handler) {
                onExportGameStepStateHandlers.splice(i, 1);
            }
        }
    }

    /**
     * Register a handler that runs every time going back (`stepHistory.back`) restores the state
     * of an earlier step. It receives that step state, so it can read back the data added by an
     * {@link addOnExportGameStepState} handler. Keep a copy of what you read
     * (e.g. with `createExportableElement`): the step state stays in use by the history.
     * @param handler The handler to register.
     * @param options `timing`: `"before"` (default) runs the handler before the storage, canvas
     * and sound are restored; `"after"` runs it once they are restored and navigation has completed.
     * @returns A function that removes the handler (same as {@link removeOnRestoreGameStepState}).
     * @example
     * ```ts
     * Game.addOnRestoreGameStepState((state) => {
     *     myLibrary.restore(createExportableElement(state.myLibraryData ?? myLibrary.defaults));
     * });
     * ```
     */
    export function addOnRestoreGameStepState(
        handler: pixivninterface.OnRestoreGameStepStateHandler,
        options: pixivninterface.OnRestoreGameStateOptions = {},
    ) {
        onRestoreGameStepStateHandlers.push({ handler, timing: options.timing ?? "before" });
        return () => removeOnRestoreGameStepState(handler);
    }

    /**
     * Remove a handler previously registered with {@link addOnRestoreGameStepState}, whatever its
     * timing. Other handlers stay registered.
     * @param handler The handler to remove.
     */
    export function removeOnRestoreGameStepState(
        handler: pixivninterface.OnRestoreGameStepStateHandler,
    ) {
        for (let i = onRestoreGameStepStateHandlers.length - 1; i >= 0; i--) {
            if (onRestoreGameStepStateHandlers[i].handler === handler) {
                onRestoreGameStepStateHandlers.splice(i, 1);
            }
        }
    }

    async function runOnExportGameStepState(state: GameStepState) {
        // Snapshot so (un)registrations made by a handler don't affect the current run.
        for (const handler of onExportGameStepStateHandlers.slice()) {
            await handler(state as pixivninterface.GameStepStateData);
        }
    }

    async function runOnRestoreGameStepState(
        state: GameStepState,
        timing: pixivninterface.GameStateHookTiming,
    ) {
        // Snapshot so (un)registrations made by a handler don't affect the current run.
        for (const entry of onRestoreGameStepStateHandlers.slice()) {
            if (entry.timing === timing) {
                await entry.handler(state as pixivninterface.GameStepStateData);
            }
        }
    }

    /**
     * Get all the game data. It can be used to save the game.
     * Handlers registered with {@link addOnExportGameState} run on the result before it is returned.
     * @returns The game data
     */
    export async function exportGameState(): Promise<pixivninterface.GameState> {
        // Canvas usage is optional - when Game.init() was never given a canvas element,
        // canvas.export() would throw (and log an error) just to be caught here.
        const canvasData = canvasUtils.canvas.isInitialized ? canvasUtils.canvas.export() : {};
        const state: pixivninterface.GameState = {
            pixivn_version: PIXIVN_VERSION,
            stepData: narrationUtils.narration.export(),
            storageData: await storageUtils.storage.export(),
            canvasData: canvasData as canvasUtils.CanvasGameState,
            soundData: soundUtils.sound.export(),
            historyData: await historyUtils.stepHistory.export(),
            path: getGamePath(),
        };
        // Snapshot so (un)registrations made by a handler don't affect the current run.
        for (const handler of onExportGameStateHandlers.slice()) {
            await handler(state);
        }
        return state;
    }

    /**
     * Load the save data.
     * Handlers registered with {@link addOnRestoreGameState} run before and/or after the built-in
     * restoration, according to their `timing`.
     * @param data The save data object to restore the game state from.
     */
    export async function restoreGameState(data: pixivninterface.GameState): Promise<void> {
        await runOnRestoreGameState(data, "before");
        historyUtils.stepHistory.restore(data.historyData);
        // Storage first: labels whose steps are generated from game state need it to compute
        // the step sha1s used to check the save against the current version of the game.
        storageUtils.storage.restore(data.storageData);
        const savedOpenedLabels = data.stepData?.openedLabels ?? [];
        const validation =
            narrationUtils.NarrationManagerStatic.validateOpenedLabels(savedOpenedLabels);
        if (validation.status === "invalid") {
            const rewound = await rewindToValidState();
            if (rewound) {
                await runOnRestoreGameState(data, "after");
                return;
            }
            // The rewind tried (and restored the storage of) older states: put the saved one back.
            storageUtils.storage.restore(data.storageData);
        }
        const openedLabels =
            validation.status === "invalid"
                ? narrationUtils.NarrationManagerStatic.repairOpenedLabels(savedOpenedLabels)
                : validation.openedLabels;
        await narrationUtils.narration.restore(
            { ...data.stepData, openedLabels },
            lastHistoryStep(),
        );
        try {
            if (canvasUtils.canvas.isInitialized) {
                await canvasUtils.canvas.restore(data.canvasData);
            }
            await soundUtils.sound.restore(data.soundData);
        } catch (_e) {}
        await GameUnifier.navigate(data.path);
        if (savedOpenedLabels.length > 0 && openedLabels.length === 0) {
            await GameUnifier.runOnError(
                new PixiError(
                    "obsolete_save",
                    "The save is not compatible with this version of the game: the labels it was in no longer exist and the history can't go back to a valid step",
                ),
                {},
            );
        }
        await runOnRestoreGameState(data, "after");
    }

    function lastHistoryStep() {
        const lastKey = historyUtils.stepHistory.lastKey;
        return typeof lastKey === "number"
            ? historyUtils.stepHistory.stepsInfoMap.get(lastKey) || null
            : null;
    }

    /**
     * Called while loading a save whose narration position is no longer valid in this version of
     * the game (a label was deleted/renamed, or its current step was changed or removed). Goes back,
     * in memory only, through the save's history to the most recent step that is still valid, and
     * restores the game there with a single restoration of every module.
     * @returns `true` if a valid step was found and restored.
     */
    async function rewindToValidState(): Promise<boolean> {
        let openedLabels: narrationUtils.OpenedLabel[] = [];
        const state = await historyUtils.stepHistory.rewindUntil((candidate) => {
            if (!candidate.openedLabels?.length) {
                return false;
            }
            storageUtils.storage.restore(candidate.storage);
            const validation = narrationUtils.NarrationManagerStatic.validateOpenedLabels(
                candidate.openedLabels,
            );
            openedLabels = validation.openedLabels;
            return validation.status !== "invalid";
        });
        if (!state) {
            return false;
        }
        logger.warn(
            "The save was made at a point of the story that was changed in this version of the game, so it was loaded from the most recent step that still exists",
        );
        const stepCounter = GameUnifier.stepCounter;
        await narrationUtils.narration.restore({ openedLabels, stepCounter }, lastHistoryStep());
        await GameUnifier.restoreGameStepState({ ...state, openedLabels }, GameUnifier.navigate);
        return true;
    }

    /**
     * Start the game with a label. This function will clear all the game data and start the narration from the specified label.
     * @param label The label to start the game with. It can be a string or a LabelAbstract instance. If it is a string, it will be used as the id of the label to start. If it is a LabelAbstract instance, it will be used directly. If the label is not found, an error will be thrown.
     * @param props The properties to pass to the label. It will be passed to the {@link StepLabelType} of the label when it is executed.
     * @returns The result of the label execution. It can be a {@link StepLabelResultType} or a Promise that resolves to a {@link StepLabelResultType}.
     */
    export async function start<T extends {} = {}>(
        label: narrationUtils.LabelAbstract<any, T> | narrationUtils.LabelIdType,
        props: narrationUtils.StepLabelPropsType<T>,
    ) {
        Game.clear();
        return await narrationUtils.narration.call(label, props);
    }

    /**
     * Convert a JSON string to a save data
     * @param json The JSON string
     * @returns The save data
     */
    export function jsonToGameState(json: string): pixivninterface.GameState {
        return JSON.parse(json);
    }

    /**
     * Function to be executed at the end of the game. It should be set in the game initialization.
     * @example
     * ```ts
     * Game.onEnd(async (props) => {
     *    props.navigate("/end")
     * })
     * ```
     */
    export function onEnd(value: narrationUtils.StepLabelType) {
        GameUnifier.onEnd = value;
    }

    /**
     * Register an error handler. Multiple handlers can be registered; they
     * will be executed in registration order.
     *
     * You can also check if the error is an instance of {@link PixiError} to handle specific errors related to Pixi’VN.
     *
     * @example
     * ```ts
     * // Register a synchronous error handler
     * Game.addOnError((error, props) => {
     *    props.notify("An error occurred")
     *    // send a notification to GlitchTip, Sentry, etc...
     * })
     *
     * // Register an error handler for Pixi’VN specific errors
     * Game.addOnError((error, { notify }) => {
     *     if (error instanceof PixiError) {
     *         // ...
     *     }
     * });
     *
     * // Register an asynchronous error handler
     * Game.addOnError(async (error, props) => {
     *    await logErrorToServer(error)
     *    props.notify("An error occurred")
     * })
     *
     * // Register an error handler with step restoration/rollback
     * Game.addOnError(async (error, props) => {
     *    // Restore the game state to the previous step
     *    await stepHistory.back(props)
     *    props.notify("An error occurred, returning to previous step")
     * })
     * ```
     */
    export function addOnError(value: OnErrorHandler) {
        return GameUnifier.addOnError(value);
    }

    /**
     * Remove a previously registered error handler.
     */
    export function removeOnError(handler: OnErrorHandler) {
        return GameUnifier.removeOnError(handler);
    }
    /**
     * Is a function that will be executed before any step is executed.
     * @param stepId The index of the `step` being executed
     * @param label The `label` containing the `step`
     * @returns
     */
    export function onStepStart(
        value: (stepId: number, label: narrationUtils.LabelAbstract<any>) => void | Promise<void>,
    ) {
        narrationUtils.NarrationManagerStatic.onStepStart = value;
    }
    /**
     * Is a function that will be executed in {@link onStepStart} if the id of the step is 0
     * and when the user laods a save file.
     * When you load a save file, will be executed all onLoadingLabel functions of the {@link narrationUtils.narration}.openedLabels.
     * It is useful for example to make sure all images used have been cached
     * @param stepId The index of the `step` being executed
     * @param label The `label` being executed
     * @returns
     * @example
     * ```ts
     * Game.onLoadingLabel(async (stepId, label) => {
     *     await Assets.load('path/to/image1.png')
     *     await Assets.load('path/to/image2.png')
     * })
     * ```
     */
    export function onLoadingLabel(
        value: (stepId: number, label: narrationUtils.LabelAbstract<any>) => void | Promise<void>,
    ) {
        narrationUtils.NarrationManagerStatic.onLoadingLabel = value;
    }
    /**
     * Is a function that will be executed when the step ends.
     * @param stepId The index of the `step` that ended
     * @param label The `label` containing the `step`
     * @returns
     */
    export function onStepEnd(
        value: (stepId: number, label: narrationUtils.LabelAbstract<any>) => void | Promise<void>,
    ) {
        narrationUtils.NarrationManagerStatic.onStepEnd = value;
    }
    /**
     * Is a function that will be executed every time a label is about to be started, either via
     * `narration.call`, `narration.jump`, or a choice of type `"call"` / `"jump"`.
     *
     * By default (when this is not set), the label starts immediately, exactly like before this hook
     * existed. If you set it, you take control: call `defaultStart()` yourself whenever you actually
     * want the label to run — right away, or later (e.g. on a subsequent player action in your
     * template). Until `defaultStart()` is called, nothing about the label happens: it is not added to
     * the history and no step of it runs.
     * @example
     * ```ts
     * Game.onLabelStarting((labelId, props, options, defaultStart) => {
     *     pendingLabelStart = defaultStart; // keep it for later, don't run it now
     * })
     * ```
     */
    export function onLabelStarting(
        value: (
            labelId: narrationUtils.LabelIdType,
            props: narrationUtils.StepLabelPropsType,
            options: {
                choiceMade?: number;
                closeCurrentLabel?: boolean;
                type: string;
            },
            defaultStart: () => Promise<narrationUtils.StepLabelResultType>,
        ) => narrationUtils.StepLabelResultType | Promise<narrationUtils.StepLabelResultType>,
    ) {
        narrationUtils.NarrationManagerStatic.onLabelStarting = value;
    }
    /**
     * Is a function that will be executed every time the current label is about to close because it
     * naturally ran out of steps and control is returning to the label that called it.
     *
     * By default (when this is not set), the label closes immediately, exactly like before this hook
     * existed. If you set it, you take control: call `defaultClose()` yourself whenever you actually
     * want the label to close — right away, or later (e.g. on a subsequent player action in your
     * template). Until `defaultClose()` is called, the label stays open and narration does not
     * continue into the parent label.
     *
     * This does not fire for a `jump` or a choice's `closeCurrentLabel` option - those close the
     * current label as part of starting a new one, so {@link onLabelStarting} already covers
     * deferring them.
     * @example
     * ```ts
     * Game.onLabelClosing((labelId, props, defaultClose) => {
     *     pendingLabelClose = defaultClose; // keep it for later, don't run it now
     * })
     * ```
     */
    export function onLabelClosing(
        value: (
            labelId: narrationUtils.LabelIdType,
            props: narrationUtils.StepLabelPropsType,
            defaultClose: () => Promise<narrationUtils.StepLabelResultType>,
        ) => narrationUtils.StepLabelResultType | Promise<narrationUtils.StepLabelResultType>,
    ) {
        narrationUtils.NarrationManagerStatic.onLabelClosing = value;
    }

    /**
     * Function to be executed when navigation is requested.
     * @example
     * ```ts
     * Game.onNavigate(async (path) => {
     *    // custom navigation logic
     *    window.history.pushState({}, "title", path)
     * })
     * ```
     */
    export function onNavigate(value: (path: string) => void | Promise<void>) {
        GameUnifier.navigate = value;
    }

    /**
     * Register a handler to run immediately before a narration "continue" operation.
     * Handlers are executed in registration order and may be async. Use
     * `{@link addOnPreContinue}` / `{@link removeOnPreContinue}` to manage them programmatically.
     */
    export function addOnPreContinue(handler: () => Promise<void> | void) {
        return GameUnifier.addOnPreContinue(handler);
    }
    export function removeOnPreContinue(handler: () => Promise<void> | void) {
        return GameUnifier.removeOnPreContinue(handler);
    }

    /**
     * Optional integration point for offloading Pixi'VN's own heavy, pure computations (state
     * diffing/restoring/cloning for `stepHistory.back()`/`add()`/`export()`) to a Worker the game
     * project provides. Pixi'VN never creates a Worker itself, decides on its own which eligible
     * work actually goes through it, and falls back to computing the same thing synchronously
     * on the main thread whenever none is registered - so projects that can't or don't want to
     * use Workers (SSR, certain embeds, ...) are unaffected either way.
     *
     * The game project stays in control of the actual `new Worker(...)` call (bundler-specific
     * URL/`type: "module"` handling, CSP, lifecycle) and only needs to point that worker's
     * message handling at `handleGameWorkerMessage` from `@drincs/pixi-vn/worker`:
     *
     * ```ts
     * // main thread
     * import { Game } from "@drincs/pixi-vn";
     * const worker = new Worker(new URL("./game-worker.ts", import.meta.url), { type: "module" });
     * Game.worker.register(worker);
     *
     * // game-worker.ts
     * import { handleGameWorkerMessage } from "@drincs/pixi-vn/worker";
     * self.onmessage = async (event) => {
     *     const response = await handleGameWorkerMessage(event.data);
     *     if (response) self.postMessage(response);
     * };
     * ```
     *
     * A third-party library built on top of Pixi'VN (one with `@drincs/pixi-vn` as a peer
     * dependency) can share this same worker for its own heavy, pure computations instead of
     * needing one of its own - see `registerGameWorkerHandler` (worker side) and
     * `GameWorkerManager.custom` (main-thread side), both from `@drincs/pixi-vn/worker`.
     */
    export const worker = {
        register: (worker: Worker) => GameWorkerManager.register(worker),
        unregister: () => GameWorkerManager.unregister(),
        get isAvailable() {
            return GameWorkerManager.isAvailable;
        },
    };

    /**
     * Lets an AI agent (or any external script/browser console) drive and inspect a running game
     * through `window`, without needing to know the app's own UI wiring. Not enabled by default —
     * something must opt in, typically only in development. Two pieces are needed:
     * - `enable()`/`disable()` turn the `window` bridge on/off — the `@drincs/pixi-vn/vite` plugin's
     *   `testing` option does this automatically while its dev server is running, with no extra code.
     * - `setProps(props)` keeps the live app props (`navigate`/`t`/`toast`/etc.) available to every
     *   action — call it unconditionally from wherever your app builds those props (e.g. at the end
     *   of a `useGameProps()`-style hook), since every action needs up-to-date props whether or not
     *   testing happens to be enabled right now.
     * - `setActions(actions)` is optional: if the app wraps `narration`/`stepHistory` in its own
     *   functions to handle UI-only concerns (a loading indicator, blocking while a menu is open,
     *   refreshing cached interface data, ...), it can register those functions so `continue()`,
     *   `goBack()`, `selectChoice()`, `start()`, `jump()` and `call()` drive the game through them
     *   instead of calling `narration`/`stepHistory` directly — same as a real player action would.
     * See the `pixi-vn-testing` skill for the full guide (activation patterns, the complete command
     * surface, and cookbook snippets for a browser-driven test session).
     */
    export const testing = createGameTesting(Game);
}

export default {
    characterUtils,
    canvasUtils,
    narrationUtils,
    soundUtils,
    CANVAS_APP_GAME_LAYER_ALIAS,
    PIXIVN_VERSION,
    ...functions,
    ...pixivninterface,
    canvas: canvasUtils.canvas,
    narration: narrationUtils.narration,
    sound: soundUtils.sound,
    storage: storageUtils.storage,
    tickers,
    history: historyUtils.stepHistory,
    Game,
    GameUnifier,
};
