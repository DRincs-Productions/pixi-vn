import type {
    DialogueInterface,
    LabelAbstract,
    NarrationGameState,
    StepLabelPropsType,
    StepLabelResultType,
    StoredChoiceInterface,
} from "..";
import type { LabelIdType } from "../types/LabelIdType";
import type HistoryStep from "./HistoryStep";
import type NarrationChoicesInterface from "./NarrationChoicesInterface";
import type NarrationInputInterface from "./NarrationInputInterface";
import type NarrationLabelsInterface from "./NarrationLabelsInterface";
import type NarrationQueriesInterface from "./NarrationQueriesInterface";

export default interface NarrationManagerInterface {
    /**
     * Counter of execution times of the current step. Current execution is also included. Starts from 1.
     *
     * **Attention**: if the step index is edited or the code of step is edited, the counter will be reset.
     *
     * You can restart the counter in this way:
     * ```ts
     * narration.currentStepTimesCounter = 0
     * ```
     */
    currentStepTimesCounter: number;
    /**
     * Get a random number between min and max.
     * @param min The minimum number.
     * @param max The maximum number.
     * @param options The options.
     * @returns The random number or undefined. If options.onceonly is true and all numbers between min and max have already been generated, it will return undefined.
     */
    getRandomNumber(
        min: number,
        max: number,
        options?: {
            /**
             * If `true`, the number will be generated only once for the current `step` of the `label` (default: `false`). Note: `min` and `max` affect the storage of already generated numbers.
             * @default false
             */
            onceOnly?: boolean;
        },
    ): number | undefined;
    /**
     * This counter corresponds to the total number of steps that have been executed so far.
     *
     * **Not is the {@link history.stepsHistory}.length - 1.**
     */
    readonly stepCounter: number;

    /* Edit History Methods */

    /**
     * Save the current step to the history.
     * @returns A promise that resolves once the history is saved and the step counter is updated.
     */
    addCurrentStepToHistory(): Promise<void>;
    /**
     * Namespace for operations on the input requested to the player.
     */
    readonly input: NarrationInputInterface;
    /**
     * Namespace for operations on the opened labels.
     */
    readonly labels: NarrationLabelsInterface;
    /**
     * Namespace for queries about the current state of the narration.
     */
    readonly queries: NarrationQueriesInterface;

    /* Run Methods */

    /**
     * Return if can go to the next step. It's `false` when:
     * - A `step` is running
     * - The player must "make a choice"
     * - The player must "enter a value"
     * @returns True if can go to the next step.
     */
    readonly canContinue: boolean;
    /**
     * Execute the next step and add it to the history. If a step is already running, it will put the request in the queue,
     * and when the step is finished, it will execute the next step.
     * @param props The props to pass to the step.
     * @param options The options.
     * @returns StepLabelResultType or undefined.
     * @example
     * ```ts
     *     function nextOnClick() {
     *     setLoading(true)
     *     narration.continue(yourParams)
     *         .then((result) => {
     *             setUpdate((p) => p + 1)
     *             setLoading(false)
     *             if (result) {
     *                 // your code
     *             }
     *         })
     *         .catch((e) => {
     *             setLoading(false)
     *             console.error(e)
     *         })
     * }
     * ```
     */
    continue: (
        props: StepLabelPropsType,
        options?: {
            /**
             * The number of steps to advance. Must be a valid finite number greater than 0.
             * If NaN, Infinity, or a value less than or equal to 0 is provided, the implementation
             * will emit a warning and return early without advancing steps. @default 1
             */
            steps?: number;
            /**
             * If true, ignore the running step, ignore the choice menu/required input and run the next step immediately.
             */
            runNow?: boolean;
        },
    ) => Promise<StepLabelResultType>;
    /**
     * Execute the label, add the label to the history and execute the next step of the label.
     * @param label The label to execute or the id of the label
     * @param props The props to pass to the label.
     * @returns StepLabelResultType or undefined.
     * @throws {PixiError} when the label is not found in the registered labels.
     * @example
     * ```ts
     * narration.call(startLabel, yourParams).then((result) => {
     *     if (result) {
     *         // your code
     *     }
     * })
     * ```
     * @example
     * ```ts
     * // if you use it in a step label you should return the result.
     * return narration.call(startLabel).then((result) => {
     *     return result
     * })
     * ```
     */
    call<T extends {} = {}>(
        label: LabelAbstract<any, T> | LabelIdType,
        props: StepLabelPropsType<T>,
    ): Promise<StepLabelResultType>;
    /**
     * Execute the label, replace the current label in the history with the new label and execute the next step of the label.
     * @param label The label to execute.
     * @param props The props to pass to the label or the id of the label
     * @returns StepLabelResultType or undefined.
     * @throws {PixiError} when the label is not found in the registered labels.
     * @example
     * ```ts
     * narration.jump(startLabel, yourParams).then((result) => {
     *     if (result) {
     *         // your code
     *     }
     * })
     * ```
     * @example
     * ```ts
     * // if you use it in a step label you should return the result.
     * return narration.jump(startLabel).then((result) => {
     *     return result
     * })
     * ```
     */
    jump<T extends {}>(
        label: LabelAbstract<any, T> | LabelIdType,
        props: StepLabelPropsType<T>,
    ): Promise<StepLabelResultType>;

    /* Go Back & Refresh Methods */

    /**
     * Dialogue to be shown in the game
     */
    get dialogue(): DialogueInterface | undefined;
    /**
     * Dialogue to be shown in the game
     * @throws {PixiError} when the dialogue contains functions or class instances that cannot be serialized to JSON.
     */
    set dialogue(props: DialogueInterface | string | string[] | undefined);
    /**
     * Namespace for operations on the choices to be shown in the game.
     */
    get choices(): NarrationChoicesInterface;
    /**
     * Shortcut for {@link NarrationChoicesInterface.list}.
     * @throws {PixiError} when a choice contains functions or class instances that cannot be serialized to JSON.
     * @example
     * ```ts
     * narration.choices = [
     *     newChoiceOption("Events Test", EventsTestLabel, {}),
     *     newChoiceOption("Show Image Test", ShowImageTest, { image: "imageId" }, "call"),
     *     newChoiceOption("Ticker Test", TickerTestLabel, {}),
     *     newChoiceOption("Tinting Test", TintingTestLabel, {}, "jump"),
     *     newChoiceOption("Base Canvas Element Test", BaseCanvasElementTestLabel, {})
     * ]
     * ```
     */
    set choices(data: StoredChoiceInterface[] | undefined);
    /**
     * If true, the next dialogue text will be added to the current dialogue text.
     */
    dialogGlue: boolean;

    /**
     * Clear all narration data
     */
    clear(): void;

    /* Export and Import Methods */

    /**
     * Export the narration to an object.
     * @returns The narration in an object.
     */
    export(): NarrationGameState;
    /**
     * Restore the narration from an object.
     * @param data The narration in an object.
     */
    restore(data: object, lastHistoryStep: Omit<HistoryStep, "diff"> | null): Promise<void>;
}
