import { NARRATION_STORAGE_KEY, SYSTEM_RESERVED_STORAGE_KEYS } from "@constants";
import type { GameStepState } from "@drincs/pixi-vn";
import diff from "microdiff";
import type GameState from "../interfaces/GameState";
import { restoreDiffChanges } from "./diff-utility";
import { logger } from "./log-utility";

/** Maps an old id (the one stored in the save) to the new one. */
type IdRenames = { [oldId: string]: string };

/**
 * Options of {@link migrateGameState}.
 */
export interface GameStateMigrationOptions {
    /** Renamed label ids. */
    labels?: IdRenames;
    /** Renamed character ids (emotions, e.g. `"liam@happy"`, follow their character). */
    characters?: IdRenames;
    /** Renamed canvas component ids (the `name` passed to `canvasComponentDecorator`). */
    canvasComponents?: IdRenames;
    /** Renamed ticker ids (the name passed to `tickerDecorator`). */
    tickers?: IdRenames;
    /** Renamed filter ids (the name the filter class was registered with). */
    filters?: IdRenames;
    /**
     * Custom migration of a complete step state: it is called for the current state of the save
     * and for every state saved in its go-back history (after the renames above), so it can change
     * anything, e.g. a storage variable that was renamed. Mutate the state in place.
     */
    transformStepState?: (state: GameStepState) => void;
}

const LABELS_OPENED_KEY = `${NARRATION_STORAGE_KEY}:${SYSTEM_RESERVED_STORAGE_KEYS.OPENED_LABELS_COUNTER_KEY}`;
const STEP_TIMES_COUNTER_KEY = `${NARRATION_STORAGE_KEY}:${SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_STEP_TIMES_COUNTER_KEY}`;
const CHOICES_MADE_KEY = `${NARRATION_STORAGE_KEY}:${SYSTEM_RESERVED_STORAGE_KEYS.ALL_CHOICES_MADE_KEY}`;
const CHOICE_OPTIONS_KEY = `${NARRATION_STORAGE_KEY}:${SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_MENU_OPTIONS_MEMORY_KEY}`;
const DIALOGUE_KEY = `${NARRATION_STORAGE_KEY}:${SYSTEM_RESERVED_STORAGE_KEYS.CURRENT_DIALOGUE_MEMORY_KEY}`;
const CHARACTER_KEY_PREFIX = `${SYSTEM_RESERVED_STORAGE_KEYS.CHARACTER_CATEGORY_KEY}:`;
const EMOTION_SEPARATOR = "@";

/**
 * Migrates a save made with an older version of the game, so that it can be loaded by the current
 * one: renames the ids of labels, characters, canvas components, tickers and filters everywhere
 * they appear (current state, storage, canvas and the whole go-back history) and optionally applies
 * a custom transformation to every saved step state. The save is modified in place.
 *
 * Call it from a {@link Game.addOnRestoreGameState} handler (default `"before"` timing), so that it
 * runs on every loaded save before the engine restores it.
 *
 * @example
 * ```ts
 * import { Game, migrateGameState } from "@drincs/pixi-vn";
 *
 * Game.addOnRestoreGameState((save) =>
 *     migrateGameState(save, {
 *         labels: { old_intro: "intro" },
 *         characters: { mc: "liam" },
 *         canvasComponents: { OldAlienSprite: "AlienSprite" },
 *     }),
 * );
 * ```
 */
export function migrateGameState(save: GameState, options: GameStateMigrationOptions): void {
    const migrateStepState = (state: GameStepState) => {
        renameInStepState(state, options);
        options.transformStepState?.(state);
    };

    // The current state of the save, viewed as a step state so that it gets the same treatment.
    const current: GameStepState = {
        path: save.path,
        storage: save.storageData,
        canvas: save.canvasData,
        sound: save.soundData,
        labelIndex: save.stepData?.openedLabels?.at(-1)?.currentStepIndex ?? 0,
        openedLabels: save.stepData?.openedLabels ?? [],
    };
    migrateStepState(current);
    save.path = current.path;
    save.storageData = current.storage;
    save.canvasData = current.canvas;
    save.soundData = current.sound;
    if (save.stepData) {
        save.stepData.openedLabels = current.openedLabels;
    }

    if (save.historyData) {
        migrateHistory(save.historyData, options, migrateStepState);
    }
}

/**
 * The history stores the latest step state (`originalStepData`) and, for each checkpoint, the
 * diff that leads to it from the previous one. The diffs refer to positions (e.g. array indexes)
 * that a migration may change, so they can't be edited directly: every state is rebuilt, migrated
 * and the diffs are computed again.
 */
function migrateHistory(
    history: GameState["historyData"],
    options: GameStateMigrationOptions,
    migrateStepState: (state: GameStepState) => void,
) {
    for (const step of history.stepsHistory ?? []) {
        if (step.currentLabel) {
            step.currentLabel = rename(options.labels, step.currentLabel);
        }
        renameInOpenedLabels(step.openedLabels, options.labels);
        renameInChoices(step.choices, options.labels);
        renameInDialogue(step.dialogue, options.characters);
    }

    const latest = history.originalStepData;
    if (!latest) {
        return;
    }
    const checkpoints = (history.stepsHistory ?? [])
        .filter((step) => step.diff)
        .sort((a, b) => b.index - a.index);
    // states[0] is the latest state, states[i + 1] the one before checkpoints[i]
    const states: GameStepState[] = [latest];
    try {
        for (const step of checkpoints) {
            states.push(restoreDiffChanges(states[states.length - 1], step.diff ?? []));
        }
    } catch (e) {
        logger.error("The go-back history of the save can't be migrated, so it is removed", e);
        history.stepsHistory = history.stepsHistory.map((step) => ({ ...step, diff: undefined }));
        migrateStepState(latest);
        return;
    }
    states.forEach(migrateStepState);
    checkpoints.forEach((step, i) => {
        step.diff = diff(states[i + 1], states[i]);
    });
    history.originalStepData = states[0];
}

function renameInStepState(state: GameStepState, options: GameStateMigrationOptions) {
    renameInOpenedLabels(state.openedLabels, options.labels);
    if (state.storage) {
        renameInStorage(state.storage, options);
    }
    if (state.canvas) {
        renameInCanvas(state.canvas, options);
    }
}

function rename(renames: IdRenames | undefined, id: string): string {
    return renames && Object.hasOwn(renames, id) ? renames[id] : id;
}

function renameKeys<T>(renames: IdRenames | undefined, obj: { [key: string]: T }) {
    if (!renames || !obj || typeof obj !== "object") {
        return obj;
    }
    const result: { [key: string]: T } = {};
    for (const [key, value] of Object.entries(obj)) {
        result[rename(renames, key)] = value;
    }
    return result;
}

/** Renames a character id that may carry an emotion (`"id@emotion"`). */
function renameCharacter(renames: IdRenames | undefined, id: string): string {
    if (!renames) {
        return id;
    }
    if (Object.hasOwn(renames, id)) {
        return renames[id];
    }
    const separatorIndex = id.indexOf(EMOTION_SEPARATOR);
    if (separatorIndex < 0) {
        return id;
    }
    return rename(renames, id.slice(0, separatorIndex)) + id.slice(separatorIndex);
}

function renameInOpenedLabels(openedLabels: { label: string }[] | undefined, labels?: IdRenames) {
    if (!labels || !Array.isArray(openedLabels)) {
        return;
    }
    for (const item of openedLabels) {
        item.label = rename(labels, item.label);
    }
}

function renameInChoices(choices: unknown, labels?: IdRenames) {
    if (!labels || !Array.isArray(choices)) {
        return;
    }
    for (const choice of choices as { label?: unknown }[]) {
        if (typeof choice?.label === "string") {
            choice.label = rename(labels, choice.label);
        }
    }
}

function renameInDialogue(dialogue: { character?: unknown } | undefined, characters?: IdRenames) {
    if (characters && dialogue && typeof dialogue.character === "string") {
        dialogue.character = renameCharacter(characters, dialogue.character);
    }
}

function renameInStorage(
    storage: { main?: { key: string; value: any }[] },
    options: GameStateMigrationOptions,
) {
    const { labels, characters } = options;
    if (!Array.isArray(storage.main)) {
        return;
    }
    for (const item of storage.main) {
        switch (item.key) {
            case LABELS_OPENED_KEY:
            case STEP_TIMES_COUNTER_KEY:
                item.value = renameKeys(labels, item.value);
                break;
            case CHOICES_MADE_KEY:
                if (labels && Array.isArray(item.value)) {
                    for (const choice of item.value) {
                        choice.labelId = rename(labels, choice.labelId);
                    }
                }
                break;
            case CHOICE_OPTIONS_KEY:
                renameInChoices(item.value, labels);
                break;
            case DIALOGUE_KEY:
                renameInDialogue(item.value, characters);
                break;
            default:
                if (characters && item.key.startsWith(CHARACTER_KEY_PREFIX)) {
                    // "character:<id>[@emotion]:<property>"
                    const rest = item.key.slice(CHARACTER_KEY_PREFIX.length);
                    const separatorIndex = rest.indexOf(":");
                    if (separatorIndex > 0) {
                        const id = renameCharacter(characters, rest.slice(0, separatorIndex));
                        item.key = CHARACTER_KEY_PREFIX + id + rest.slice(separatorIndex);
                    }
                }
        }
    }
}

function renameInCanvas(canvas: any, options: GameStateMigrationOptions) {
    const { canvasComponents, tickers, filters } = options;
    const renameInMemory = (memory: any) => {
        if (!memory || typeof memory !== "object") {
            return;
        }
        if (typeof memory.pixivnId === "string") {
            memory.pixivnId = rename(canvasComponents, memory.pixivnId);
        }
        if (Array.isArray(memory.pixivnFilters)) {
            for (const filter of memory.pixivnFilters) {
                filter.filterId = rename(filters, filter.filterId);
            }
        }
        if (Array.isArray(memory.elements)) {
            memory.elements.forEach(renameInMemory);
        }
    };
    Object.values(canvas.elements ?? {}).forEach(renameInMemory);
    renameInMemory(canvas.stage);
    if (tickers) {
        for (const ticker of Object.values<any>(canvas.tickers ?? {})) {
            ticker.id = rename(tickers, ticker.id);
        }
        for (const sequences of Object.values<any>(canvas.tickersSteps ?? {})) {
            for (const sequence of Object.values<any>(sequences ?? {})) {
                for (const step of sequence?.steps ?? []) {
                    if (typeof step?.ticker === "string") {
                        step.ticker = rename(tickers, step.ticker);
                    }
                }
            }
        }
    }
}
