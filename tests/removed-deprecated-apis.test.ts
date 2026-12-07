import { describe, expect, test } from "vitest";
import { narration, storage } from "../src";

/**
 * The flat aliases of the narration and storage namespaces were removed in v1.10.0: only the
 * namespaced APIs remain (see `skills/migration/v1.10.0.md`).
 */
describe("narration flat aliases (removed in v1.10.0)", () => {
    test.each([
        "openedLabels",
        "currentLabel",
        "closeCurrentLabel",
        "closeAllLabels",
        "isLabelAlreadyCompleted",
        "alreadyCurrentStepMadeChoices",
        "isCurrentStepAlreadyOpened",
        "getTimesLabelOpened",
        "getTimesChoiceMade",
        "selectChoice",
        "inputValue",
        "isRequiredInput",
        "inputType",
        "requestInput",
        "removeInputRequest",
    ])("narration.%s is no longer available", (name) => {
        expect(name in narration).toBe(false);
    });

    test("the namespaced replacements are available", () => {
        expect(Array.isArray(narration.labels.opened)).toBe(true);
        expect(typeof narration.labels.closeCurrent).toBe("function");
        expect(typeof narration.labels.closeAll).toBe("function");
        expect(typeof narration.queries.isLabelAlreadyCompleted).toBe("function");
        expect(typeof narration.queries.timesLabelOpened).toBe("function");
        expect(typeof narration.queries.timesChoiceMade).toBe("function");
        expect(typeof narration.choices.select).toBe("function");
        expect(typeof narration.input.request).toBe("function");
        expect(typeof narration.input.removeRequest).toBe("function");
    });

    test("narration.input keeps the behavior of the removed flat aliases", () => {
        narration.input.request({ type: "string" }, "Alice");
        expect(narration.input.isRequired).toBe(true);
        expect(narration.input.type).toBe("string");
        expect(narration.input.value).toBe("Alice");

        narration.input.value = "Bob";
        expect(narration.input.isRequired).toBe(false);
        expect(narration.input.value).toBe("Bob");

        narration.input.request();
        expect(narration.input.value).toBeUndefined();
        narration.input.removeRequest();
        expect(narration.input.isRequired).toBe(false);
        expect(narration.input.type).toBeUndefined();
    });

    test("narration.labels methods work when detached from the namespace", () => {
        const { closeCurrent, closeAll } = narration.labels;
        expect(() => closeCurrent()).not.toThrow();
        expect(() => closeAll()).not.toThrow();
    });
});

describe("storage flat aliases (removed in v1.10.0)", () => {
    test.each(["setTempVariable", "removeTempVariable", "setFlag", "getFlag"])(
        "storage.%s is no longer available",
        (name) => {
            expect(name in storage).toBe(false);
        },
    );
});
