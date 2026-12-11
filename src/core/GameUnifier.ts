import type OnErrorHandler from "@core/OnErrorHandler";
import PixiError from "@core/PixiError";
import type { CharacterInterface, GameStepState, HistoryInfo } from "@drincs/pixi-vn";
import type { CanvasBaseInterface } from "@drincs/pixi-vn/canvas";
import type { Filter, UPDATE_PRIORITY } from "@drincs/pixi-vn/pixi.js";
import type {
    StepLabelPropsType,
    StepLabelResultType,
    StepLabelType,
} from "@narration/types/StepLabelType";
import type { StorageElementType } from "@storage/types/StorageElementType";
import { logger } from "@utils/log-utility";

export default class GameUnifier {
    static init(options: {
        /**
         * The navigate function.
         * @param path The path to navigate to.
         * @returns
         */
        navigate?: (path: string) => void | Promise<void>;
        /**
         * This function returns the current step counter. This counter corresponds to the total number of steps that have been executed so far.
         *
         * If your game engine does not have a history of steps, you can return 0.
         */
        getStepCounter: () => number;
        /**
         * This function sets the current step counter.
         *
         * If your game engine does not have a history of steps, you can not set the step counter.
         */
        setStepCounter: (value: number) => void;
        /**
         * This function returns the current state of the game step.
         *
         * If your game engine does not have a history of steps, you can return an empty object.
         */
        getCurrentGameStepState: () => GameStepState | Promise<GameStepState>;
        /**
         * This function restores the game step state.
         *
         * If your game engine does not have a history of steps, you can return a resolved promise.
         *
         * @param state The state to restore.
         * @param navigate The function to navigate to the restored path.
         */
        restoreGameStepState: (
            state: GameStepState,
            navigate: (path: string) => void | Promise<void>,
        ) => Promise<void>;
        /**
         * This function returns the number of opened labels.
         *
         * If your game engine does not have a narration system, you can return 0.
         */
        getOpenedLabels: () => number;
        /**
         * This function is called to process the pending navigation requests (continue/back).
         */
        processNavigationRequests: (
            navigationRequestsCount: number,
            props: StepLabelPropsType<any>,
        ) => {
            newValue: number;
            result: Promise<StepLabelResultType>;
        };
        /**
         * This function returns the value of a variable.
         * @param key The key of the variable.
         * @returns The value of the variable.
         */
        getVariable: <T = StorageElementType>(prefix: string, key: string) => T | undefined;
        /**
         * This function sets the value of a variable.
         * @param key The key of the variable.
         * @param value The value of the variable.
         */
        setVariable: (prefix: string, key: string, value: StorageElementType) => void;
        /**
         * This function removes a variable.
         * @param key The key of the variable.
         */
        removeVariable: (prefix: string, key: string) => void;
        /**
         * This function returns the value of a flag.
         * @param name The name of the flag.
         */
        getFlag: (name: string) => boolean;
        /**
         * This function sets the value of a flag.
         * @param name The name of the flag.
         * @param value The value of the flag.
         */
        setFlag: (name: string, value: boolean) => void;
        /**
         * This function is called after the narration.continue() method is executed.
         *
         * It can be used to clear old temporary variables.
         *
         * @param openedLabelsNumber The number of opened labels.
         */
        onLabelClosing?: (openedLabelsNumber: number) => void;
        /**
         * Add a history step to the history.
         *
         * If your game engine does not have a history of steps, you can return a resolved promise.
         *
         * @param historyInfo The history information.
         * @param opstions Options to add the step.
         */
        addHistoryItem(
            historyInfo?: HistoryInfo,
            opstions?: {
                /**
                 * If true, the step will not be added to the history if the current step is the same as the last step.
                 */
                ignoreSameStep?: boolean;
            },
        ): void | Promise<void>;
        /**
         * This function returns the character by its id.
         * @param id The id of the character.
         * @returns The character or undefined if it does not exist.
         */
        getCharacter: (id: string) => CharacterInterface | undefined;
        /**
         * This function is called to animate a component.
         * @param components - The PixiJS component(s) to animate.
         * @param keyframes - The keyframes to animate the component(s) with.
         * @param options - Additional options for the animation, including duration, easing, and ticker.
         * @param priority - The priority of the ticker. @default UPDATE_PRIORITY.NORMAL
         * @returns The id of tickers.
         * @template T - The type of Pixi’VN component(s) being animated.
         */
        animate: <T extends CanvasBaseInterface<any>>(
            components: T | string | (string | T)[],
            keyframes: any,
            options?: any,
            priority?: UPDATE_PRIORITY,
        ) => string | undefined;
        /**
         * This function is called to play a timeline of animations on canvas components
         * (`canvas.timeline(...).play()`).
         * @param steps - The steps of the timeline (plain data: `{ target, parameters, position }` or
         * `{ label, position }`).
         * @param options - The options of the whole timeline.
         * @param priority - The priority of the ticker. @default UPDATE_PRIORITY.NORMAL
         * @returns The id of the ticker.
         */
        timeline?: (steps: any[], options?: any, priority?: UPDATE_PRIORITY) => string | undefined;
        /**
         * This function is called to animate either a `Filter`'s own properties, or a plain numeric
         * "progress" value with no live target (as opposed to {@link animate}, which animates a canvas
         * element's properties). The latter is the generic mechanism behind the mask-based transitions
         * (wipe/iris/split): they have no canvas element or Filter property to write directly, just a
         * number and a side effect.
         * @param components - The canvas element alias(es) the filter is attached to, or otherwise
         * associated with this animation (kept alive/cleaned up alongside them), not the animation
         * target itself.
         * @param filter - The `Filter` instance to animate, or `undefined` to animate a plain value
         * instead (in which case `keyframes` describes that value, e.g. `{ value: [0, 1] }`, and `apply`
         * is required).
         * @param keyframes - The keyframes to animate the filter's properties (or the plain value) with.
         * @param options - Additional options for the animation, including duration, easing, and ticker.
         * @param priority - The priority of the ticker. @default UPDATE_PRIORITY.NORMAL
         * @param apply - Called on every frame with the current interpolated value - required when
         * `filter` is `undefined`, ignored otherwise.
         * @param cleanup - Called once, right before completion handling, to detach/destroy the filter or
         * tear down whatever `apply` was driving.
         * @returns The id of the ticker.
         */
        animateFilter: (
            components: string | string[],
            filter: Filter | undefined,
            keyframes: any,
            options?: any,
            priority?: UPDATE_PRIORITY,
            apply?: (value: number) => void,
            cleanup?: () => void,
            valueRef?: { alias: string; config: unknown },
        ) => string | undefined;
        /**
         * This function removes one or more canvas components by alias. Used by the `tickers` module's
         * `onComplete` to honor `aliasToRemoveAfter` without importing `@drincs/pixi-vn/canvas` directly
         * (which would close an import cycle, since `canvas` depends on `tickers`).
         * @param alias - The alias(es) of the canvas component(s) to remove.
         */
        removeCanvasComponent: (alias: string | string[]) => void;
        /**
         * This function checks whether a canvas component with the given alias currently exists. Used by
         * the `tickers` module to prune ticker/alias associations for components no longer on the canvas,
         * without importing `@drincs/pixi-vn/canvas` directly (see {@link removeCanvasComponent}).
         * @param alias - The alias of the canvas component to check.
         */
        canvasComponentExists: (alias: string) => boolean;
    }) {
        if (options.navigate) GameUnifier._navigate = options.navigate;
        GameUnifier._getStepCounter = options.getStepCounter;
        GameUnifier._setStepCounter = options.setStepCounter;
        GameUnifier._getCurrentGameStepState = options.getCurrentGameStepState;
        GameUnifier._restoreGameStepState = options.restoreGameStepState;
        GameUnifier._getOpenedLabels = options.getOpenedLabels;
        GameUnifier._processNavigationRequests = options.processNavigationRequests;
        GameUnifier._getVariable = options.getVariable;
        GameUnifier._setVariable = options.setVariable;
        GameUnifier._removeVariable = options.removeVariable;
        GameUnifier._getFlag = options.getFlag;
        GameUnifier._setFlag = options.setFlag;
        if (options.onLabelClosing) GameUnifier._onLabelClosing = options.onLabelClosing;
        GameUnifier._addHistoryItem = options.addHistoryItem;
        GameUnifier._getCharacter = options.getCharacter;
        GameUnifier._animate = options.animate;
        GameUnifier._animateFilter = options.animateFilter;
        if (options.timeline) GameUnifier._timeline = options.timeline;
        GameUnifier._removeCanvasComponent = options.removeCanvasComponent;
        GameUnifier._canvasComponentExists = options.canvasComponentExists;
    }
    private static _navigate: (path: string) => void | Promise<void> = () => {
        logger.warn(
            "Navigate function not initialized. You should add the navigate function in the Game.init() method.",
        );
    };
    /**
     * The navigate function.
     * @param path The path to navigate to.
     * @returns
     */
    static get navigate() {
        return GameUnifier._navigate;
    }
    static set navigate(value: (path: string) => void | Promise<void>) {
        GameUnifier._navigate = value;
    }
    private static _getStepCounter: () => number = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    private static _setStepCounter: (value: number) => void = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    /**
     * Returns the current step counter. This counter corresponds to the total number of steps that have been executed so far.
     * @throws {PixiError} when `Game.init()` has not been called yet.
     */
    static get stepCounter() {
        return GameUnifier._getStepCounter();
    }
    /**
     * Returns the current state of the game step.
     * @throws {PixiError} when `Game.init()` has not been called yet.
     */
    static set stepCounter(value: number) {
        GameUnifier._setStepCounter(value);
    }
    private static _getCurrentGameStepState: () => GameStepState | Promise<GameStepState> = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    /**
     * Returns the current state of the game step.
     * @throws {PixiError} when `Game.init()` has not been called yet.
     */
    static get currentGameStepState() {
        return GameUnifier._getCurrentGameStepState();
    }
    private static _restoreGameStepState: (
        state: GameStepState,
        navigate: (path: string) => void | Promise<void>,
    ) => Promise<void> = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    /**
     * Restores the game step state.
     * @param state The state to restore.
     * @param navigate The function to navigate to the restored path.
     */
    static get restoreGameStepState() {
        return GameUnifier._restoreGameStepState;
    }
    private static _getOpenedLabels: () => number = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    /**
     * Returns the number of opened labels.
     * @throws {PixiError} when `Game.init()` has not been called yet.
     */
    static get openedLabels() {
        return GameUnifier._getOpenedLabels();
    }
    private static _onPreContinueHandlers: Array<() => Promise<void> | void> = [];
    /**
     * Register a handler to run immediately before a narration "continue" operation.
     * Handlers are executed in registration order and may be async. Use
     * `{@link addOnPreContinue}` / `{@link removeOnPreContinue}` to manage them programmatically.
     */
    static addOnPreContinue(handler: () => Promise<void> | void) {
        GameUnifier._onPreContinueHandlers.push(handler);
    }
    static removeOnPreContinue(handler: () => Promise<void> | void) {
        GameUnifier._onPreContinueHandlers = GameUnifier._onPreContinueHandlers.filter(
            (h) => h !== handler,
        );
    }
    static clearOnPreContinueHandlers() {
        GameUnifier._onPreContinueHandlers = [];
    }
    private static async runOnPreContinue() {
        // Execute handlers concurrently using a shallow copy to avoid
        // mutation during iteration. All handlers are started immediately
        // and we wait for all to complete.
        const handlers = GameUnifier._onPreContinueHandlers.slice();
        await Promise.all(handlers.map((h) => h()));
    }
    /**
     * This function is called immediately before a narration "continue" operation.
     */
    static get onPreContinue() {
        return GameUnifier.runOnPreContinue;
    }
    /**
     * Number of pending navigation requests (continue/back).
     * Positive values indicate pending continue requests,
     * negative values indicate pending back requests.
     */
    private static navigationRequestsCount: number = 0;
    /**
     * Promise-based lock to ensure only one processNavigationRequests executes at a time.
     * This prevents race conditions in the read-modify-write operation.
     */
    private static processNavigationLock: Promise<void> = Promise.resolve();
    /**
     * This function is called to get the number of pending continue requests.
     * Returns a positive count of pending continue requests when navigationRequestsCount is positive.
     * If it is > 0, after the stepsRunning is 0, the next step will be executed.
     */
    static get continueRequestsCount() {
        return GameUnifier.navigationRequestsCount;
    }
    /**
     * This function is called to increase the number of pending continue requests.
     * Note: While the increment operation itself is atomic, the overall navigation
     * processing uses a lock in processNavigationRequests to ensure atomicity of
     * read-modify-write operations across async boundaries.
     * @param amount The number of steps to increase. Default is 1.
     */
    static increaseContinueRequest(amount: number = 1) {
        GameUnifier.navigationRequestsCount += amount;
    }
    /**
     * This function is called to get the number of pending back requests.
     * Returns the negation of navigationRequestsCount:
     * - Positive value (absolute value of navigationRequestsCount) when navigationRequestsCount is negative (back requests pending)
     * - Negative value when navigationRequestsCount is positive (continue requests pending)
     * - Zero when navigationRequestsCount is zero (no requests pending)
     * If it is > 0, after the stepsRunning is 0, the previous step will be executed.
     */
    static get backRequestsCount() {
        return -1 * GameUnifier.navigationRequestsCount;
    }
    /**
     * This function is called to increase the number of pending back requests.
     * Note: While the decrement operation itself is atomic, the overall navigation
     * processing uses a lock in processNavigationRequests to ensure atomicity of
     * read-modify-write operations across async boundaries.
     * @param amount The number of steps to increase. Default is 1.
     */
    static increaseBackRequest(amount: number = 1) {
        GameUnifier.navigationRequestsCount -= amount;
    }
    private static _processNavigationRequests: (
        navigationRequestsCount: number,
        props: StepLabelPropsType<any>,
    ) => {
        newValue: number;
        result: Promise<StepLabelResultType>;
    } = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    /**
     * This function processes the pending navigation requests (continue/back).
     * @throws {PixiError} when `Game.init()` has not been called yet.
     */
    static async processNavigationRequests(props: StepLabelPropsType<any>) {
        const processResult = GameUnifier._processNavigationRequests(
            GameUnifier.navigationRequestsCount,
            props,
        );
        GameUnifier.navigationRequestsCount = processResult.newValue;

        // Hold the lock until the async navigation operation completes
        const result = await processResult.result;
        return result;
    }
    private static _getVariable: <T = StorageElementType>(
        prefix: string,
        key: string,
    ) => T | undefined = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    /**
     * This function returns the value of a variable.
     * @param key The key of the variable.
     * @returns The value of the variable.
     */
    static get getVariable() {
        return GameUnifier._getVariable;
    }
    private static _setVariable: (prefix: string, key: string, value: StorageElementType) => void =
        () => {
            logger.error("Method not implemented, you should initialize the Game: Game.init()");
            throw new PixiError(
                "not_implemented",
                "Method not implemented, you should initialize the Game: Game.init()",
            );
        };
    /**
     * This function sets the value of a variable.
     * @param key The key of the variable.
     * @param value The value of the variable.
     */
    static get setVariable() {
        return GameUnifier._setVariable;
    }
    private static _removeVariable: (prefix: string, key: string) => void = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    /**
     * This function removes a variable.
     * @param key The key of the variable.
     */
    static get removeVariable() {
        return GameUnifier._removeVariable;
    }
    private static _getFlag: (name: string) => boolean = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    /**
     * This function returns the value of a flag.
     * @param name The name of the flag.
     */
    static get getFlag() {
        return GameUnifier._getFlag;
    }
    private static _setFlag: (name: string, value: boolean) => void = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    /**
     * This function sets the value of a flag.
     * @param name The name of the flag.
     * @param value The value of the flag.
     */
    static get setFlag() {
        return GameUnifier._setFlag;
    }
    private static _onLabelClosing: (openedLabelsNumber: number) => void = () => {};
    /**
     * This function is called after the narration.continue() method is executed
     * It can be used to clear old temporary variables.
     * @param openedLabelsNumber The number of opened labels.
     */
    static get onLabelClosing() {
        return GameUnifier._onLabelClosing;
    }
    private static _addHistoryItem: (
        historyInfo?: HistoryInfo,
        opstions?: {
            /**
             * If true, the step will not be added to the history if the current step is the same as the last step.
             */
            ignoreSameStep?: boolean;
        },
    ) => void | Promise<void> = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    /**
     * Add a history step to the history.
     * @param historyInfo The history information.
     * @param opstions Options to add the step.
     */
    static get addHistoryItem() {
        return GameUnifier._addHistoryItem;
    }
    /**
     * Count of currently executing steps.
     * If a step triggers a narration.continue(), this number is greater than 1.
     */
    static runningStepsCount: number = 0;
    private static _getCharacter: (id: string) => CharacterInterface | undefined = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError("not_implemented", "Method not implemented.");
    };
    /**
     * This function returns the character by its id.
     * @param id The id of the character.
     * @returns The character or undefined if it does not exist.
     */
    static get getCharacter() {
        return GameUnifier._getCharacter;
    }

    static onEnd?: StepLabelType;

    // New: list of registered error handlers. Handlers are executed in
    // registration order and may be async.
    private static _onErrorHandlers: Array<OnErrorHandler> = [];

    static addOnError(handler: OnErrorHandler) {
        GameUnifier._onErrorHandlers.push(handler);
        return () => GameUnifier.removeOnError(handler);
    }

    static removeOnError(handler: OnErrorHandler) {
        GameUnifier._onErrorHandlers = GameUnifier._onErrorHandlers.filter((h) => h !== handler);
    }

    static clearOnErrorHandlers() {
        GameUnifier._onErrorHandlers.length = 0;
    }

    static async runOnError(error: unknown, props: StepLabelPropsType<any> | {}) {
        for (const h of GameUnifier._onErrorHandlers.slice()) {
            try {
                await h(error, props);
            } catch (e) {
                logger.error("Error in onError handler", e as any);
            }
        }
    }
    private static _animate: <T extends CanvasBaseInterface<any>>(
        components: T | string | (string | T)[],
        keyframes: any,
        options?: any,
        priority?: UPDATE_PRIORITY,
    ) => string | undefined = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    /**
     * This function is called to animate a component.
     * @param components - The PixiJS component(s) to animate.
     * @param keyframes - The keyframes to animate the component(s) with.
     * @param options - Additional options for the animation, including duration, easing, and ticker.
     * @param priority - The priority of the ticker. @default UPDATE_PRIORITY.NORMAL
     * @returns The id of tickers.
     * @template T - The type of Pixi’VN component(s) being animated.
     */
    static get animate() {
        return GameUnifier._animate;
    }
    private static _timeline: (
        steps: any[],
        options?: any,
        priority?: UPDATE_PRIORITY,
    ) => string | undefined = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    /**
     * This function is called to play a timeline of animations on canvas components.
     * @returns The id of the ticker.
     */
    static get timeline() {
        return GameUnifier._timeline;
    }
    private static _animateFilter: (
        components: string | string[],
        filter: Filter | undefined,
        keyframes: any,
        options?: any,
        priority?: UPDATE_PRIORITY,
        apply?: (value: number) => void,
        cleanup?: () => void,
        valueRef?: { alias: string; config: unknown },
    ) => string | undefined = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    /**
     * This function is called to animate a `Filter`'s own properties, or a plain numeric "progress"
     * value when no `filter` is given. See {@link animate} for animating a canvas element's properties
     * instead.
     * @returns The id of the ticker.
     */
    static get animateFilter() {
        return GameUnifier._animateFilter;
    }
    private static _removeCanvasComponent: (alias: string | string[]) => void = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    /**
     * Removes one or more canvas components by alias. See the `removeCanvasComponent` option of
     * {@link init} for why this exists.
     */
    static get removeCanvasComponent() {
        return GameUnifier._removeCanvasComponent;
    }
    private static _canvasComponentExists: (alias: string) => boolean = () => {
        logger.error("Method not implemented, you should initialize the Game: Game.init()");
        throw new PixiError(
            "not_implemented",
            "Method not implemented, you should initialize the Game: Game.init()",
        );
    };
    /**
     * Checks whether a canvas component with the given alias currently exists. See the
     * `canvasComponentExists` option of {@link init} for why this exists.
     */
    static get canvasComponentExists() {
        return GameUnifier._canvasComponentExists;
    }
}
