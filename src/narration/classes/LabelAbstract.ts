import RegisteredLabels from "@narration/decorators/RegisteredLabels";
import type LabelProps from "@narration/interfaces/LabelProps";
import type { StepLabelType } from "@narration/types/StepLabelType";

export default abstract class LabelAbstract<TLabel, TProps extends {} = {}, StepIdType = number>
    implements LabelProps<TLabel, StepIdType>
{
    /**
     * @param id is the id of the label
     * @param props is the properties of the label
     */
    constructor(id: string, props?: LabelProps<TLabel, StepIdType>) {
        this.id = id;
        this._onStepStart = props?.onStepStart;
        this._onLoadingLabel = props?.onLoadingLabel;
        this._onStepEnd = props?.onStepEnd;
    }

    /**
     * Get the id of the label. This variable is used in the system to get the label by id, {@link RegisteredLabels.get}
     */
    readonly id: string;

    /**
     * Get the number of steps in the label. This variable is used in the system to get the number of steps in the label.
     * @returns The number of steps in the label
     */
    public abstract get stepCount(): number;

    /**
     * Get the sha of the step
     * @param index Index of the step
     */
    public abstract getStepSha(stepId: StepIdType): string | undefined;

    /**
     * Whether the steps (and so their sha) of this label instance can change over time, for example
     * because they are generated from the game state. The steps of a label that is not dynamic are
     * expected to stay the same for the whole lifetime of the instance: a new version of the label
     * is a new instance.
     *
     * The completion of a dynamic label is not checked against the current version of the label
     * (see `narration.queries.isLabelAlreadyCompleted`).
     * @default false
     */
    public get hasDynamicSteps(): boolean {
        return false;
    }

    /**
     * Get the step by id
     * @param stepId Id of the step
     * @return The step or undefined if it does not exist
     */
    public abstract getStepById(stepId: StepIdType): StepLabelType<TProps> | undefined;

    private _onStepStart: ((stepId: StepIdType, label: TLabel) => void | Promise<void>) | undefined;
    public get onStepStart():
        | ((stepId: StepIdType, label: TLabel) => void | Promise<void>)
        | undefined {
        return async (stepId: StepIdType, label: TLabel) => {
            if (this._onLoadingLabel && stepId === 0) {
                await this._onLoadingLabel(stepId, label);
            }
            if (this._onStepStart) {
                return await this._onStepStart(stepId, label);
            }
        };
    }

    private _onLoadingLabel:
        | ((stepId: StepIdType, label: TLabel) => void | Promise<void>)
        | undefined;
    public get onLoadingLabel():
        | ((stepId: StepIdType, label: TLabel) => void | Promise<void>)
        | undefined {
        return this._onLoadingLabel;
    }

    private _onStepEnd: ((stepId: StepIdType, label: TLabel) => void | Promise<void>) | undefined;
    public get onStepEnd():
        | ((stepId: StepIdType, label: TLabel) => void | Promise<void>)
        | undefined {
        return this._onStepEnd;
    }
}
