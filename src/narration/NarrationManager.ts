import { NARRATION_STORAGE_KEY, SYSTEM_RESERVED_STORAGE_KEYS } from "@constants";
import type { CharacterInterface, DialogueInterface } from "@drincs/pixi-vn";
import { GameUnifier, PixiError } from "@drincs/pixi-vn/core";
import type { StorageElementType } from "@drincs/pixi-vn/storage";
import type LabelAbstract from "@narration/classes/LabelAbstract";
import RegisteredLabels from "@narration/decorators/RegisteredLabels";
import type { StoredDialogue } from "@narration/interfaces/DialogueInterface";
import type HistoryStep from "@narration/interfaces/HistoryStep";
import { AdditionalShaSpetsEnum } from "@narration/interfaces/HistoryStep";
import type NarrationChoicesInterface from "@narration/interfaces/NarrationChoicesInterface";
import type NarrationGameState from "@narration/interfaces/NarrationGameState";
import type NarrationInputInterface from "@narration/interfaces/NarrationInputInterface";
import type NarrationLabelsInterface from "@narration/interfaces/NarrationLabelsInterface";
import type NarrationManagerInterface from "@narration/interfaces/NarrationManagerInterface";
import type NarrationQueriesInterface from "@narration/interfaces/NarrationQueriesInterface";
import type StoredChoiceInterface from "@narration/interfaces/StoredChoiceInterface";
import type { StoredIndexedChoiceInterface } from "@narration/interfaces/StoredChoiceInterface";
import NarrationManagerStatic from "@narration/NarrationManagerStatic";
import type ChoicesMadeType from "@narration/types/ChoicesMadeType";
import type { InputInfo } from "@narration/types/InputInfo";
import type { LabelIdType } from "@narration/types/LabelIdType";
import type { StepLabelPropsType, StepLabelResultType } from "@narration/types/StepLabelType";
import { createExportableElement } from "@utils/export-utility";
import { logger } from "@utils/log-utility";

/**
 * This class is a class that manages the steps and labels of the game.
 */
export default class NarrationManager implements NarrationManagerInterface {
    get currentStepTimesCounter(): number {
        return NarrationManagerStatic.getCurrentStepTimesCounter();
    }
    set currentStepTimesCounter(_: 0) {
        NarrationManagerStatic.resetCurrentStepTimesCounter();
    }
    getRandomNumber(
        min: number,
        max: number,
        options: { onceOnly?: boolean } = {},
    ): number | undefined {
        return NarrationManagerStatic.getRandomNumber(min, max, options);
    }
    get stepCounter() {
        return NarrationManagerStatic._stepCounter;
    }

    /* Edit History Methods */

    /**
     * Add a label to the history.
     * @param stepSha The sha1 of the step.
     * @param options The options.
     */
    private async addStepHistory(
        stepSha: string,
        options: {
            choiceMade?: number;
            ignoreSameStep?: boolean;
        } = {},
    ) {
        const { choiceMade, ignoreSameStep } = options;
        let dialogue: StoredDialogue | undefined;
        let choices: StoredChoiceInterface[] | undefined;
        let inputValue: StorageElementType | undefined;
        const isGlued =
            GameUnifier.getVariable(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.LAST_STEP_GLUED,
            ) === this.stepCounter;
        if (
            GameUnifier.getVariable<number>(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.LAST_DIALOGUE_ADDED_IN_STEP_MEMORY_KEY,
            ) === this.stepCounter
        ) {
            dialogue = GameUnifier.getVariable<StoredDialogue>(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_DIALOGUE_MEMORY_KEY,
            );
        }
        if (
            GameUnifier.getVariable<number>(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.LAST_MENU_OPTIONS_ADDED_IN_STEP_MEMORY_KEY,
            ) === this.stepCounter
        ) {
            choices = GameUnifier.getVariable<any>(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_MENU_OPTIONS_MEMORY_KEY,
            ) as StoredChoiceInterface[];
        }
        if (
            GameUnifier.getVariable<StorageElementType>(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.LAST_INPUT_ADDED_IN_STEP_MEMORY_KEY,
            ) === this.stepCounter
        ) {
            inputValue = GameUnifier.getVariable(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_INPUT_VALUE_MEMORY_KEY,
            );
        }
        const openedLabels = NarrationManagerStatic.openedLabels;
        const historyInfo: Omit<HistoryStep, "diff"> = {
            currentLabel: NarrationManagerStatic.currentLabelId,
            dialogue: dialogue,
            choices: choices,
            stepSha1: stepSha,
            index: this.stepCounter,
            labelStepIndex: NarrationManagerStatic.currentLabelStepIndex,
            choiceIndexMade: choiceMade,
            inputValue: inputValue,
            ...(this.input.isRequired ? { isRequiredInput: true } : {}),
            alreadyMadeChoices: this.getAlreadyMadeChoicesForSha(stepSha),
            isGlued: isGlued,
            openedLabels: openedLabels,
        };
        NarrationManagerStatic.originalOpenedLabels = openedLabels;
        // Awaited so the step is actually recorded (and readable from currentPageParagraphs)
        // before this call returns - runCurrentStep awaits addStepHistory in turn, so by the
        // time continue() resolves and the caller's invalidateInterfaceData() runs, this
        // step's dialogue is guaranteed to be there instead of racing a still-pending write.
        await GameUnifier.addHistoryItem(historyInfo, { ignoreSameStep });
        NarrationManagerStatic.lastHistoryStep = historyInfo;
        NarrationManagerStatic.increaseStepCounter();
    }
    /**
     * Returns the choice indices already made at the current step, identified by the given SHA.
     * Uses the provided SHA directly instead of re-calling the label's step generator,
     * which may return a different array if the step mutated the state that the generator depends on.
     */
    private getAlreadyMadeChoicesForSha(stepSha: string): number[] | undefined {
        const currentLabelStepIndex = NarrationManagerStatic.currentLabelStepIndex;
        const currentLabel = this.labels.current;
        if (currentLabelStepIndex === null || !currentLabel) {
            return undefined;
        }
        return NarrationManagerStatic.allChoicesMade
            .filter(
                (choice) =>
                    choice.labelId === currentLabel.id &&
                    choice.stepIndex === currentLabelStepIndex &&
                    choice.stepSha1 === stepSha,
            )
            .map((c) => c.choiceIndex);
    }
    public readonly labels: NarrationLabelsInterface = {
        get opened() {
            return NarrationManagerStatic.openedLabels;
        },
        get current(): LabelAbstract<any> | undefined {
            return NarrationManagerStatic._currentLabel;
        },
        closeCurrent: () => {
            if (!NarrationManagerStatic.currentLabelId) {
                logger.warn("No label to close");
                return;
            }
            if (!NarrationManagerStatic._currentLabel) {
                logger.error("currentLabel not found");
                return;
            }
            const openedLabels = NarrationManagerStatic.openedLabels;
            openedLabels.pop();
            NarrationManagerStatic.openedLabels = openedLabels;
            GameUnifier.onLabelClosing(NarrationManagerStatic.openedLabels.length);
        },
        closeAll: () => {
            while (NarrationManagerStatic.openedLabels.length > 0) {
                this.labels.closeCurrent();
                GameUnifier.onLabelClosing(NarrationManagerStatic.openedLabels.length);
            }
        },
    };
    private get alreadyCurrentStepMadeChoicesObj(): ChoicesMadeType[] | undefined {
        const currentLabelStepIndex = NarrationManagerStatic.currentLabelStepIndex;
        const currentLabel = this.labels.current;
        if (currentLabelStepIndex === null || !currentLabel) {
            return undefined;
        }
        let stepSha = currentLabel.getStepSha(currentLabelStepIndex);
        if (!stepSha) {
            logger.warn("stepSha not found, setting to ERROR");
            stepSha = AdditionalShaSpetsEnum.ERROR;
        }
        return NarrationManagerStatic.allChoicesMade.filter((choice) => {
            return (
                choice.labelId === currentLabel?.id &&
                choice.stepIndex === currentLabelStepIndex &&
                choice.stepSha1 === stepSha
            );
        });
    }
    public readonly queries: NarrationQueriesInterface = (() => {
        const self = this;
        return {
            isLabelAlreadyCompleted: (label: LabelIdType | LabelAbstract<any>) =>
                NarrationManagerStatic.isLabelCompleted(typeof label === "string" ? label : label.id),
            get isCurrentLabelAlreadyCompleted() {
                const current = NarrationManagerStatic.currentLabelId;
                return current ? NarrationManagerStatic.isLabelCompleted(current) : false;
            },
            get alreadyCurrentStepMadeChoices() {
                return self.alreadyCurrentStepMadeChoicesObj?.map((choice) => choice.choiceIndex);
            },
            get isCurrentStepAlreadyOpened() {
                const currentLabel = NarrationManagerStatic.currentLabelId;
                if (currentLabel) {
                    const lastStep =
                        NarrationManagerStatic.allOpenedLabels[currentLabel]?.openCount || 0;
                    if (
                        NarrationManagerStatic.currentLabelStepIndex &&
                        lastStep >= NarrationManagerStatic.currentLabelStepIndex
                    ) {
                        return true;
                    }
                }
                return false;
            },
            timesLabelOpened: (label: LabelIdType) =>
                NarrationManagerStatic.allOpenedLabels[label]?.openCount || 0,
            timesChoiceMade: (index: number) =>
                self.alreadyCurrentStepMadeChoicesObj?.find(
                    (choice) => choice.choiceIndex === index,
                )?.madeTimes || 0,
        };
    })();
    addCurrentStepToHistory(): Promise<void> {
        return this.addStepHistory(AdditionalShaSpetsEnum.DEVELOPER, { ignoreSameStep: true });
    }

    /* Run Methods */

    private getCanContinue(options?: {
        /**
         * If true, show a warning in the console.
         * @default false
         */
        showWarn?: boolean;
    }): boolean {
        const showWarn = options?.showWarn || false;
        const choiceMenuOptions = this.choicesValue;
        if (choiceMenuOptions && choiceMenuOptions.length > 0) {
            showWarn && logger.warn("The player must make a choice");
            return false;
        }
        if (this.input.isRequired) {
            showWarn && logger.warn("The player must enter a value");
            return false;
        }
        return true;
    }
    get canContinue(): boolean {
        if (GameUnifier.runningStepsCount !== 0) {
            return false;
        }
        if (this.labels.opened.length === 0) {
            return false;
        }
        return this.getCanContinue();
    }
    private async onStepStart(label: LabelAbstract<any, any>, stepId: number) {
        const res: (void | Promise<void> | Promise<void[]>)[] = [];
        if (label.onStepStart) {
            res.push(label.onStepStart(stepId, label));
        }
        if (NarrationManagerStatic.onStepStart) {
            res.push(NarrationManagerStatic.onStepStart(stepId, label));
        }
        return await Promise.all(res);
    }
    private async onStepEnd(label: LabelAbstract<any, any>, stepId: number) {
        const res: (void | Promise<void>)[] = [];
        if (label.onStepEnd) {
            res.push(label.onStepEnd(stepId, label));
        }
        if (NarrationManagerStatic.onStepEnd) {
            res.push(NarrationManagerStatic.onStepEnd(stepId, label));
        }
        return await Promise.all(res);
    }
    public async continue(
        props: StepLabelPropsType,
        options: { steps?: number; runNow?: boolean; choiceMade?: number } = {},
    ) {
        const { runNow = false, steps = 1 } = options;
        if (!Number.isFinite(steps)) {
            logger.warn(
                `[continue] The parameter steps must be a valid finite number, received: ${steps}`,
            );
            return;
        }
        if (steps <= 0) {
            logger.warn(
                `[continue] The parameter steps must be greater than 0, received: ${steps}`,
            );
            return;
        }
        if (!runNow && !this.getCanContinue({ showWarn: true })) {
            return;
        }
        if (!runNow && GameUnifier.runningStepsCount !== 0) {
            GameUnifier.increaseContinueRequest(steps);
            return;
        }
        if (steps > 1) {
            GameUnifier.increaseContinueRequest(steps - 1);
        }
        GameUnifier.runningStepsCount++;
        let result: StepLabelResultType;
        try {
            if (GameUnifier.runningStepsCount === 1) {
                await GameUnifier.onPreContinue();
            }
            NarrationManagerStatic.increaseCurrentStepIndex();
            result = await this.runCurrentStep(props, options);
        } catch (e) {
            logger.error("Error continuing", e);
            throw e;
        }
        GameUnifier.runningStepsCount--;
        return (await this.afterRunCurrentStep(props)) || result;
    }
    private async afterRunCurrentStep(props: StepLabelPropsType<any>) {
        if (GameUnifier.runningStepsCount === 0 && GameUnifier.continueRequestsCount !== 0) {
            return await GameUnifier.processNavigationRequests(props);
        }
        if (this.labels.opened.length === 0) {
            if (GameUnifier.onEnd) {
                return await GameUnifier.onEnd(props, { labelId: "end" });
            } else {
                logger.error(
                    "The end of the game is not managed, so the game is blocked. Read this documentation to know how to manage the end of the game: https://pixi-vn.com/start/other-narrative-features.html#how-manage-the-end-of-the-game",
                );
            }
        }
    }
    /**
     * Execute the current step and add it to the history.
     * @param props The props to pass to the step.
     * @param options The options.
     * @returns StepLabelResultType or undefined.
     */
    private async runCurrentStep<T extends {}>(
        props: StepLabelPropsType<T>,
        options: {
            /**
             * The index of the choice made by the player. (This params is used in the choice menu)
             */
            choiceMade?: number;
        } = {},
    ): Promise<StepLabelResultType> {
        const { choiceMade } = options;
        if (NarrationManagerStatic.currentLabelId) {
            const currentLabelStepIndex = NarrationManagerStatic.currentLabelStepIndex;
            if (currentLabelStepIndex === null) {
                logger.error("currentLabelStepIndex is null");
                return;
            }
            const currentLabel = NarrationManagerStatic._currentLabel as
                | LabelAbstract<any, T>
                | undefined;
            if (!currentLabel) {
                logger.error("currentLabel not found");
                return;
            }
            if (currentLabel.stepCount > currentLabelStepIndex) {
                try {
                    await this.onStepStart(currentLabel, currentLabelStepIndex);
                } catch (e) {
                    logger.error("Error running onStepStart", e);
                    if (this.onStepError) {
                        await this.onStepError(e, props);
                    }
                    return;
                }
                const step = currentLabel.getStepById(currentLabelStepIndex);
                if (!step) {
                    logger.error("step not found");
                    return;
                }
                let stepSha = currentLabel.getStepSha(currentLabelStepIndex);
                if (!stepSha) {
                    logger.warn("stepSha not found, setting to ERROR");
                    stepSha = AdditionalShaSpetsEnum.ERROR;
                }
                // Recorded before running the step, so a label called from within it is
                // pushed on top of a parent entry that already carries its sha.
                NarrationManagerStatic.setCurrentStepSha(stepSha);
                let result: StepLabelResultType | undefined;
                let err: unknown;
                try {
                    result = await step(props, { labelId: currentLabel.id });
                } catch (e) {
                    logger.error("Error running step", e);
                    err = e;
                }

                try {
                    const choiceMenuOptions = this.choicesValue;
                    if (choiceMenuOptions?.length === 1 && choiceMenuOptions[0].autoSelect) {
                        const choice = choiceMenuOptions[0];
                        result = await this.selectChoiceItem(choice, props);
                    }
                } catch (e) {
                    logger.error("Error auto-selecting choice", e);
                    if (!err) {
                        err = e;
                    }
                }

                try {
                    const lastHistoryStep = NarrationManagerStatic.lastHistoryStep;
                    if (choiceMade !== undefined && lastHistoryStep) {
                        stepSha = lastHistoryStep.stepSha1;
                        if (!stepSha) {
                            logger.warn("stepSha not found, setting to ERROR");
                            stepSha = AdditionalShaSpetsEnum.ERROR;
                        }
                        NarrationManagerStatic.addChoicesMade(
                            lastHistoryStep.currentLabel || "error",
                            typeof lastHistoryStep.labelStepIndex === "number"
                                ? lastHistoryStep.labelStepIndex
                                : -1,
                            lastHistoryStep.stepSha1 || AdditionalShaSpetsEnum.ERROR,
                            choiceMade,
                        );
                        NarrationManagerStatic.choiceMadeTemp = choiceMade;
                    }
                } catch (e) {
                    logger.warn("Error adding choice made to history", e);
                }

                try {
                    // Only add to history if is the main step (not a nested call/jump)
                    if (GameUnifier.runningStepsCount === 1) {
                        NarrationManagerStatic.addLabelHistory(
                            currentLabel.id,
                            currentLabelStepIndex,
                        );
                        await this.addStepHistory(stepSha, {
                            ...options,
                            choiceMade: NarrationManagerStatic.choiceMadeTemp,
                        });
                        NarrationManagerStatic.choiceMadeTemp = undefined;
                    }
                } catch (e) {
                    logger.warn("Error adding step to history", e);
                }

                try {
                    this.labels.current &&
                        (await this.onStepEnd(
                            this.labels.current,
                            NarrationManagerStatic.currentLabelStepIndex || 0,
                        ));
                } catch (e) {
                    logger.warn("Error running onStepEnd", e);
                }

                if (err && this.onStepError) {
                    await this.onStepError(err, props);
                }
                return result;
            } else if (this.labels.opened.length >= 1) {
                // Route through closeLabel() even when there's no parent to return to (the
                // outermost label running out of steps, about to end the game) - otherwise a
                // registered onLabelClosing hook never gets a chance to defer this close, and
                // the game ends inside the same continue() call that ran the last step, before
                // the app can let the player see it.
                return await this.closeLabel(currentLabel.id, props, options);
            }
        } else if (this.labels.opened.length === 0) {
            return;
        } else {
            logger.error("currentLabelId not found");
        }
    }
    /**
     * Close the current label because it naturally ran out of steps, then continue narration - into
     * the label that called it, if any is still on the stack, or into {@link Game.onEnd} if this was
     * the last one. This is the only path that closes a label without also starting another one (unlike
     * `jump` or a choice's `closeCurrentLabel`, which close the current label as part of
     * {@link startLabel}, already deferrable via {@link NarrationManagerStatic.onLabelStarting}).
     *
     * If {@link NarrationManagerStatic.onLabelClosing} is set, it takes over: it is called instead of
     * the default content, and it receives a `defaultClose` callback that runs that default content, so
     * it can decide whether (and when) the label actually closes - this applies even when there's no
     * parent left, so an app can defer the very last close and let the player see the final paragraph
     * before the game actually ends.
     * @param labelId The id of the label that is closing.
     * @param props The props to pass onward once narration continues.
     * @param options Options forwarded to the resumed `continue` call.
     */
    private async closeLabel(
        labelId: LabelIdType,
        props: StepLabelPropsType,
        options: { steps?: number; runNow?: boolean; choiceMade?: number },
    ): Promise<StepLabelResultType> {
        // Recorded as soon as the label runs out of steps, even if onLabelClosing defers the close.
        NarrationManagerStatic.markLabelCompleted(labelId);
        const defaultClose = async (): Promise<StepLabelResultType> => {
            this.labels.closeCurrent();
            return await this.continue(props, options);
        };
        if (NarrationManagerStatic.onLabelClosing) {
            return await NarrationManagerStatic.onLabelClosing(labelId, props, defaultClose);
        }
        return await defaultClose();
    }
    /**
     * Push the given label onto the opened labels stack and run its first step, optionally closing
     * the current label first. Shared by {@link call} and {@link jump}, which only differ in whether
     * the current label must be closed first and in the verb used in error logs.
     *
     * If {@link NarrationManagerStatic.onLabelStarting} is set, it takes over: it is called instead of
     * the default content, and it receives a `defaultStart` callback that runs that default content, so
     * it can decide whether (and when) the label actually starts.
     * @param labelId The id of the label to start.
     * @param props The props to pass to the label.
     * @param options Additional options.
     * @throws {PixiError} when the label is not found in the registered labels.
     */
    private async startLabel<T extends {}>(
        labelId: LabelIdType,
        props: StepLabelPropsType<T>,
        options: {
            choiceMade?: number;
            closeCurrentLabel?: boolean;
            /**
             * Verb used in the error log if starting the label fails, e.g. `"calling"` or `"jumping to"`.
             */
            type: string;
        },
    ): Promise<StepLabelResultType> {
        const defaultStart = async (): Promise<StepLabelResultType> => {
            const { choiceMade, closeCurrentLabel, type } = options;
            if (closeCurrentLabel && this.labels.opened.length > 0) {
                this.labels.closeCurrent();
            }
            GameUnifier.runningStepsCount++;
            let result: StepLabelResultType;
            try {
                const tempLabel = RegisteredLabels.get<LabelAbstract<any, T>>(labelId);
                if (!tempLabel) {
                    throw new PixiError("unregistered_element", `Label ${labelId} not found`);
                }

                NarrationManagerStatic.pushNewLabel(tempLabel.id);
                result = await this.runCurrentStep<T>(props, { choiceMade: choiceMade });
            } catch (e) {
                logger.error(`Error ${type} label`, e);
                throw e;
            }
            GameUnifier.runningStepsCount--;
            return (await this.afterRunCurrentStep(props)) || result;
        };
        if (NarrationManagerStatic.onLabelStarting) {
            return await NarrationManagerStatic.onLabelStarting(
                labelId,
                props,
                options,
                defaultStart,
            );
        }
        return await defaultStart();
    }
    /**
     * Execute the label and add it to the history. (It's similar to Ren'Py's call function)
     * @param label The label to execute or the id of the label.
     * @param props The props to pass to the label.
     * @param options Additional options.
     * @returns StepLabelResultType or undefined.
     * @throws {PixiError} when the label is not found in the registered labels.
     */
    public async call<T extends {} = {}>(
        label: LabelAbstract<any, T> | LabelIdType,
        props: StepLabelPropsType<T>,
        options?: {
            /**
             * The index of the choice made by the player. (This params is used in the choice menu)
             */
            choiceMade?: number;
        },
    ): Promise<StepLabelResultType> {
        const { choiceMade } = options || {};
        let labelId: LabelIdType;
        if (typeof label === "string") {
            labelId = label;
        } else {
            labelId = label.id;
        }
        return await this.startLabel<T>(labelId, props, { choiceMade, type: "calling" });
    }
    /**
     * Execute the label, close the current label, execute the new label and add the new label to the history. (It's similar to Ren'Py's jump function)
     * @param label The label to execute or the id of the label.
     * @param props The props to pass to the label.
     * @param options Additional options.
     * @returns StepLabelResultType or undefined.
     * @throws {PixiError} when the label is not found in the registered labels.
     */
    public async jump<T extends {}>(
        label: LabelAbstract<any, T> | LabelIdType,
        props: StepLabelPropsType<T>,
        options?: {
            /**
             * The index of the choice made by the player. (This params is used in the choice menu)
             */
            choiceMade?: number;
        },
    ): Promise<StepLabelResultType> {
        if (this.stepCounter === 0) {
            return await this.call(label, props, options);
        }
        const { choiceMade } = options || {};
        let labelId: LabelIdType;
        if (typeof label === "string") {
            labelId = label;
        } else {
            labelId = label.id;
        }
        return await this.startLabel<T>(labelId, props, {
            choiceMade,
            closeCurrentLabel: true,
            type: "jumping to",
        });
    }
    /**
     * Select a choice from the choice menu and close the choice menu. Exposed as `choices.select`.
     * @param item The choice item selected by the player.
     * @param props The props to pass to the label.
     * @returns StepLabelResultType or undefined.
     * @throws {PixiError} when the choice type is not `"call"`, `"jump"`, or `"close"`.
     */
    private async selectChoiceItem<T extends {}>(
        item: StoredIndexedChoiceInterface,
        props: StepLabelPropsType<T>,
    ): Promise<StepLabelResultType> {
        this.choicesValue = undefined;
        const type = item.type;
        switch (type) {
            case "call":
                return await this.call(
                    item.label,
                    { ...item.props, ...props },
                    {
                        choiceMade: item.choiceIndex,
                    },
                );
            case "jump":
                return await this.jump(
                    item.label,
                    { ...item.props, ...props },
                    {
                        choiceMade: item.choiceIndex,
                    },
                );
            case "close":
                return await this.closeChoiceMenu(item, { ...item.props, ...props });
            default:
                logger.error(`Type ${type} not found`);
                throw new PixiError("invalid_usage", `Type ${type} not found`);
        }
    }
    /**
     * When the player is in a choice menu, can use this function to exit to the choice menu.
     * @param choice
     * @param props
     * @returns StepLabelResultType or undefined.
     * @throws {PixiError} when `choice.type` is not `"close"`.
     * @example
     * ```ts
     * narration.closeChoiceMenu(yourParams).then((result) => {
     *     if (result) {
     *         // your code
     *     }
     * })
     * ```
     */
    public async closeChoiceMenu<T extends {} = {}>(
        choice: StoredIndexedChoiceInterface,
        props: StepLabelPropsType<T>,
    ): Promise<StepLabelResultType> {
        if (choice.type !== "close") {
            logger.error("For closeChoiceMenu, the type must be close");
            throw new PixiError("invalid_usage", "For closeChoiceMenu, the type must be close");
        }
        let choiceMade: number | undefined;
        if (typeof choice.choiceIndex === "number") {
            choiceMade = choice.choiceIndex;
        }
        if (choice.closeCurrentLabel) {
            this.labels.closeCurrent();
        }
        return await this.continue(props, { choiceMade });
    }

    /* Go Back & Refresh Methods */

    private get onStepError() {
        // Always return a runner that calls GameUnifier.runOnError so that
        // all registered handlers (including the legacy single `onError`)
        // are executed in order.
        return async (error: unknown, props: StepLabelPropsType) => {
            try {
                await GameUnifier.runOnError(error, props);
            } catch (e) {
                logger.error("Error in onError handler", e);
            }
        };
    }

    public get dialogue():
        | (Partial<DialogueInterface> & {
              text: string | string[];
              character?: CharacterInterface | string;
          })
        | undefined {
        const dialogue = GameUnifier.getVariable<StoredDialogue>(
            NARRATION_STORAGE_KEY,
            SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_DIALOGUE_MEMORY_KEY,
        );
        if (!dialogue) {
            return undefined;
        }
        return {
            ...dialogue,
            character: dialogue.character
                ? GameUnifier.getCharacter(dialogue.character) || dialogue.character
                : undefined,
        };
    }
    /**
     * Dialogue to be shown in the game.
     * @throws {PixiError} when the dialogue contains functions or class instances that cannot be serialized to JSON.
     */
    public set dialogue(dialogue: DialogueInterface | string | string[] | undefined) {
        if (dialogue === undefined) {
            GameUnifier.setVariable(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_DIALOGUE_MEMORY_KEY,
                undefined,
            );
            return;
        }

        if (typeof dialogue === "string" || Array.isArray(dialogue)) {
            dialogue = { text: dialogue };
        }

        if (this.dialogGlue) {
            const glueDialogue = GameUnifier.getVariable<StoredDialogue>(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_DIALOGUE_MEMORY_KEY,
            );
            if (glueDialogue) {
                let newText = [];
                if (Array.isArray(glueDialogue.text)) {
                    newText = [...glueDialogue.text];
                } else {
                    newText = [glueDialogue.text];
                }
                if (Array.isArray(dialogue.text)) {
                    newText = [...newText, ...dialogue.text];
                } else {
                    newText = [...newText, dialogue.text];
                }
                dialogue.text = newText;
                dialogue.character = dialogue.character || glueDialogue.character;
            }
            GameUnifier.setVariable(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.LAST_STEP_GLUED,
                this.stepCounter,
            );
            this.dialogGlue = false;
        }
        try {
            GameUnifier.setVariable(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_DIALOGUE_MEMORY_KEY,
                createExportableElement({
                    ...dialogue,
                    character:
                        typeof dialogue.character === "string"
                            ? dialogue.character
                            : dialogue.character?.id,
                }),
            );
            GameUnifier.setVariable(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.LAST_DIALOGUE_ADDED_IN_STEP_MEMORY_KEY,
                this.stepCounter,
            );
        } catch (e) {
            logger.error("DialogueInterface cannot contain functions or classes");
            throw new PixiError(
                "not_json_serializable",
                "ChoiceInterface cannot contain functions or classes",
            );
        }
    }
    private get choicesValue(): StoredIndexedChoiceInterface[] | undefined {
        const d = GameUnifier.getVariable<any>(
            NARRATION_STORAGE_KEY,
            SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_MENU_OPTIONS_MEMORY_KEY,
        ) as StoredChoiceInterface[];
        if (d) {
            const onlyHaveNoChoice: StoredIndexedChoiceInterface[] = [];
            let options: StoredIndexedChoiceInterface[] = d.map((option, index) => {
                return {
                    ...option,
                    choiceIndex: index,
                };
            });
            const alreadyChoices = this.queries.alreadyCurrentStepMadeChoices;
            options = options.filter((option, index) => {
                if (option.oneTime) {
                    if (alreadyChoices?.includes(index)) {
                        return false;
                    }
                }
                if (option.onlyHaveNoChoice) {
                    onlyHaveNoChoice.push(option);
                    return false;
                }
                return true;
            });
            if (options.length > 0) {
                return options;
            } else if (onlyHaveNoChoice.length > 0) {
                const firstOption = onlyHaveNoChoice[0];
                return [firstOption];
            }
        }
        return undefined;
    }
    private set choicesValue(options: StoredChoiceInterface[] | undefined) {
        if (!options || options.length === 0) {
            GameUnifier.setVariable(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_MENU_OPTIONS_MEMORY_KEY,
                undefined,
            );
            return;
        }
        try {
            GameUnifier.setVariable(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_MENU_OPTIONS_MEMORY_KEY,
                createExportableElement(options) as any,
            );
            GameUnifier.setVariable(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.LAST_MENU_OPTIONS_ADDED_IN_STEP_MEMORY_KEY,
                this.stepCounter,
            );
        } catch (e) {
            logger.error("ChoiceInterface cannot contain functions or classes");
            throw new PixiError(
                "not_json_serializable",
                "ChoiceInterface cannot contain functions or classes",
            );
        }
    }
    private readonly choicesObj: NarrationChoicesInterface = (() => {
        const self = this;
        const obj = {
            select: <T extends {}>(
                item: StoredIndexedChoiceInterface,
                props: StepLabelPropsType<T>,
            ) => self.selectChoiceItem(item, props),
        };
        // list has a read type (StoredIndexedChoiceInterface[]) narrower than its write type
        // (StoredChoiceInterface[]); TS can't infer that asymmetry from an object literal getter/setter pair.
        Object.defineProperty(obj, "list", {
            get: () => self.choicesValue,
            set: (data: StoredChoiceInterface[] | undefined) => {
                self.choicesValue = data;
            },
            enumerable: true,
        });
        return obj as unknown as NarrationChoicesInterface;
    })();
    public get choices(): NarrationChoicesInterface {
        return this.choicesObj;
    }
    public set choices(data: StoredChoiceInterface[] | undefined) {
        this.choicesValue = data;
    }
    public get dialogGlue(): boolean {
        return GameUnifier.getFlag(
            SYSTEM_RESERVED_STORAGE_KEYS.ADD_NEXT_DIALOG_TEXT_INTO_THE_CURRENT_DIALOG_FLAG_KEY,
        );
    }
    public set dialogGlue(value: boolean) {
        GameUnifier.setFlag(
            SYSTEM_RESERVED_STORAGE_KEYS.ADD_NEXT_DIALOG_TEXT_INTO_THE_CURRENT_DIALOG_FLAG_KEY,
            value,
        );
    }
    public readonly input: NarrationInputInterface = (() => {
        const self = this;
        const removeRequest = () => {
            GameUnifier.removeVariable(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_INPUT_INFO_MEMORY_KEY,
            );
            GameUnifier.removeVariable(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_INPUT_VALUE_MEMORY_KEY,
            );
        };
        const getInputInfo = () =>
            GameUnifier.getVariable<InputInfo>(
                NARRATION_STORAGE_KEY,
                SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_INPUT_INFO_MEMORY_KEY,
            );
        return {
            get value(): StorageElementType {
                return GameUnifier.getVariable(
                    NARRATION_STORAGE_KEY,
                    SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_INPUT_VALUE_MEMORY_KEY,
                );
            },
            set value(value: StorageElementType) {
                removeRequest();
                GameUnifier.setVariable(
                    NARRATION_STORAGE_KEY,
                    SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_INPUT_VALUE_MEMORY_KEY,
                    value,
                );
                GameUnifier.setVariable(
                    NARRATION_STORAGE_KEY,
                    SYSTEM_RESERVED_STORAGE_KEYS.LAST_INPUT_ADDED_IN_STEP_MEMORY_KEY,
                    self.stepCounter,
                );
            },
            get isRequired() {
                return getInputInfo()?.isRequired || false;
            },
            get type() {
                return getInputInfo()?.type;
            },
            request: (
                info: Omit<InputInfo, "isRequired"> = {},
                defaultValue?: StorageElementType,
            ) => {
                (info as InputInfo).isRequired = true;
                GameUnifier.setVariable(
                    NARRATION_STORAGE_KEY,
                    SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_INPUT_INFO_MEMORY_KEY,
                    info,
                );
                if (defaultValue !== undefined) {
                    GameUnifier.setVariable(
                        NARRATION_STORAGE_KEY,
                        SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_INPUT_VALUE_MEMORY_KEY,
                        defaultValue,
                    );
                } else {
                    GameUnifier.removeVariable(
                        NARRATION_STORAGE_KEY,
                        SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_INPUT_VALUE_MEMORY_KEY,
                    );
                }
            },
            removeRequest,
        };
    })();

    public clear() {
        NarrationManagerStatic.openedLabels = [];
        NarrationManagerStatic._stepCounter = 0;
    }

    /* Export and Import Methods */

    public export(): NarrationGameState {
        return {
            openedLabels: createExportableElement(NarrationManagerStatic.openedLabels),
            stepCounter: this.stepCounter,
        };
    }

    private async onLoadingLabel(currentLabelStepIndex: number) {
        const promise = this.labels.opened.map(async (labelInfo) => {
            const res: (void | Promise<void>)[] = [];
            const label = RegisteredLabels.get(labelInfo.label);
            if (label) {
                if (label.onLoadingLabel) {
                    res.push(label.onLoadingLabel(currentLabelStepIndex, label));
                }
                if (NarrationManagerStatic.onLoadingLabel) {
                    res.push(NarrationManagerStatic.onLoadingLabel(currentLabelStepIndex, label));
                }
            }
            return await Promise.all(res);
        });
        return await Promise.all(promise);
    }
    public async restore(data: object, lastHistoryStep: Omit<HistoryStep, "diff"> | null) {
        this.clear();
        try {
            NarrationManagerStatic.lastHistoryStep = lastHistoryStep;
            if (Object.hasOwn(data, "openedLabels")) {
                NarrationManagerStatic.openedLabels = (data as NarrationGameState).openedLabels;
                NarrationManagerStatic.originalOpenedLabels = NarrationManagerStatic.openedLabels;
            } else {
                logger.warn("Could not import openedLabels data, so will be ignored");
            }
            if (Object.hasOwn(data, "stepCounter")) {
                NarrationManagerStatic._stepCounter = (data as NarrationGameState).stepCounter;
            } else {
                logger.warn("Could not import stepCounter data, so will be ignored");
            }

            try {
                await this.onLoadingLabel(NarrationManagerStatic.currentLabelStepIndex || 0);
            } catch (e) {
                logger.error("Error running onLoadingLabel", e);
            }
        } catch (e) {
            logger.error("Error importing data", e);
        }
    }
}
