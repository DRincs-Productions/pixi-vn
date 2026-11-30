import type { LabelAbstract } from "..";
import type { LabelIdType } from "../types/LabelIdType";

export default interface NarrationQueriesInterface {
    /**
     * Check if the label is already completed, that is if its current version has already run out of
     * steps. Closing a label explicitly (`labels.closeCurrent`, `jump`, a choice's
     * `closeCurrentLabel`) does not complete it.
     *
     * If the label was edited (one of its steps was changed, added or removed) after it completed, it
     * is not completed until it runs out of steps again. This check is skipped for labels with
     * dynamic steps ({@link LabelAbstract.hasDynamicSteps}) and when a step sha is not available.
     * Saves made with older versions, which don't record completions, keep the previous behavior.
     * @param label The label to check.
     * @returns True if the label is already completed.
     */
    isLabelAlreadyCompleted(label: LabelIdType | LabelAbstract<any>): boolean;
    /**
     * Check if the current label is already completed. Shortcut for
     * {@link isLabelAlreadyCompleted} applied to the current label ({@link NarrationManagerInterface.labels}.current).
     * @since 1.9.10
     * @returns True if there is a current label and it is already completed, false otherwise.
     */
    readonly isCurrentLabelAlreadyCompleted: boolean;
    /**
     * Get the choices already made in the current step. **Attention**: if the choice step index is edited or the code of choice step is edited, the result will be wrong.
     * @returns The choices already made in the current step. If there are no choices, it will return undefined.
     */
    readonly alreadyCurrentStepMadeChoices: number[] | undefined;
    /**
     * Check if the current step is already completed.
     * @returns True if the current step is already completed.
     */
    readonly isCurrentStepAlreadyOpened: boolean;
    /**
     * Get times a label has been opened.
     * @param label The label to check.
     * @returns times a label has been opened.
     */
    timesLabelOpened(label: LabelIdType): number;
    /**
     * Get times a choice has been made in the current step.
     * @param index The index of the choice.
     * @returns The number of times the choice has been made.
     */
    timesChoiceMade(index: number): number;
}
