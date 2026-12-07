import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
    Game,
    GameUnifier,
    narration,
    NarrationManagerStatic,
    newLabel,
    RegisteredLabels,
    stepHistory,
    storage,
} from "../src";

// Steps are shared between versions of a label: a step keeps its sha1 only if its source code is
// unchanged, exactly like an untouched step after a game update.
const s0 = () => {
    narration.dialogue = "s0";
};
const s1 = () => {
    narration.dialogue = "s1";
};
const s1Changed = () => {
    narration.dialogue = "S1 edited";
};

beforeEach(() => {
    Game.clear();
    RegisteredLabels.clear();
    GameUnifier.onEnd = async () => {};
});

afterEach(() => {
    GameUnifier.onEnd = undefined;
    vi.restoreAllMocks();
});

/** Start `labelId` and continue until it runs out of steps and every label is closed. */
async function playToEnd(labelId: string) {
    await narration.call(labelId, {});
    for (let i = 0; i < 20 && narration.labels.opened.length > 0; i++) {
        await narration.continue({});
    }
    expect(narration.labels.opened).toEqual([]);
}

test("a label is completed only once it runs out of steps", async () => {
    const label = newLabel("lcmp_basic", [s0, s1]);

    expect(narration.queries.isLabelAlreadyCompleted(label)).toBe(false);
    await narration.call(label, {});
    await narration.continue({});
    // the last step ran, but the label did not run out of steps yet
    expect(narration.queries.isLabelAlreadyCompleted(label)).toBe(false);
    await narration.continue({});

    expect(narration.queries.isLabelAlreadyCompleted(label)).toBe(true);
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_basic")).toBe(true);
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_basic")).toBe(true);
});

test("closing a label explicitly does not complete it", async () => {
    const label = newLabel("lcmp_explicit", [s0, s1]);
    const other = newLabel("lcmp_other", [s0]);

    await narration.call(label, {});
    await narration.continue({});
    narration.labels.closeCurrent();
    expect(narration.queries.isLabelAlreadyCompleted(label)).toBe(false);

    await narration.call(label, {});
    await narration.jump(other, {});
    expect(narration.queries.isLabelAlreadyCompleted(label)).toBe(false);
});

test("a completion is recorded when the close is deferred by onLabelClosing", async () => {
    const label = newLabel("lcmp_deferred", [s0]);
    let pendingClose: (() => Promise<unknown>) | null = null;
    NarrationManagerStatic.onLabelClosing = (_labelId, _props, defaultClose) => {
        pendingClose = defaultClose;
        return undefined;
    };
    try {
        await narration.call(label, {});
        await narration.continue({});
        expect(pendingClose).not.toBeNull();
        expect(narration.labels.opened).toMatchObject([{ label: "lcmp_deferred" }]);
        expect(narration.queries.isLabelAlreadyCompleted(label)).toBe(true);
    } finally {
        NarrationManagerStatic.onLabelClosing = undefined;
    }
});

test("editing a step without changing the step count invalidates the completion", async () => {
    newLabel("lcmp_edit", [s0, s1]);
    await playToEnd("lcmp_edit");
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_edit")).toBe(true);

    // new version of the game: same id, same number of steps, one step edited
    const edited = newLabel("lcmp_edit", [s0, s1Changed]);
    expect(edited.stepCount).toBe(2);
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_edit")).toBe(false);

    // reopening it is not enough...
    await narration.call("lcmp_edit", {});
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_edit")).toBe(false);
    await narration.continue({});
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_edit")).toBe(false);
    // ...running out of steps in the new version completes it again
    await narration.continue({});
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_edit")).toBe(true);
});

test("adding a step invalidates the completion", async () => {
    newLabel("lcmp_added", [s0]);
    await playToEnd("lcmp_added");
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_added")).toBe(true);

    newLabel("lcmp_added", [s0, s1]);
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_added")).toBe(false);
});

test("an unchanged new instance of the label stays completed", async () => {
    newLabel("lcmp_same", [s0, s1]);
    await playToEnd("lcmp_same");

    newLabel("lcmp_same", [s0, s1]);
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_same")).toBe(true);
});

test("the fingerprint is not computed by ordinary queries or per step, and is reused", async () => {
    const label = newLabel("lcmp_cache", [s0, s1, s1Changed]);
    const shaSpy = vi.spyOn(label, "getStepSha");

    // first-time query: nothing recorded, no hashing
    expect(narration.queries.isLabelAlreadyCompleted(label)).toBe(false);
    expect(shaSpy).not.toHaveBeenCalled();

    // a query while the label is still running doesn't hash either
    await narration.call(label, {});
    await narration.continue({});
    shaSpy.mockClear();
    expect(narration.queries.isLabelAlreadyCompleted(label)).toBe(false);
    expect(shaSpy).not.toHaveBeenCalled();
    narration.labels.closeAll();

    shaSpy.mockClear();
    await playToEnd(label.id);
    const firstCompletionCalls = shaSpy.mock.calls.length;

    // queries after the completion reuse the fingerprint computed when it was recorded
    shaSpy.mockClear();
    expect(narration.queries.isLabelAlreadyCompleted(label)).toBe(true);
    expect(narration.queries.isLabelAlreadyCompleted(label)).toBe(true);
    expect(shaSpy).not.toHaveBeenCalled();

    // completing the same version again doesn't recompute it
    await playToEnd(label.id);
    const secondCompletionCalls = shaSpy.mock.calls.length;
    expect(firstCompletionCalls - secondCompletionCalls).toBe(label.stepCount);
});

test("a recorded fingerprint is compared lazily, once per label version", async () => {
    newLabel("lcmp_lazy", [s0, s1]);
    await playToEnd("lcmp_lazy");

    const edited = newLabel("lcmp_lazy", [s0, s1Changed]);
    const shaSpy = vi.spyOn(edited, "getStepSha");
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_lazy")).toBe(false);
    expect(shaSpy).toHaveBeenCalledTimes(edited.stepCount);
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_lazy")).toBe(false);
    expect(shaSpy).toHaveBeenCalledTimes(edited.stepCount);
});

test("completing a label keeps its storage counters, and reopening keeps the completion", async () => {
    newLabel("lcmp_counters", [s0, s1]);
    await playToEnd("lcmp_counters");
    await narration.call("lcmp_counters", {});

    expect(NarrationManagerStatic.allOpenedLabels.lcmp_counters).toEqual({
        biggestStep: 1,
        openCount: 2,
        completedFingerprint: expect.any(String),
    });
    expect(narration.queries.timesLabelOpened("lcmp_counters")).toBe(2);
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_counters")).toBe(true);
});

test("legacy records without a fingerprint keep the previous behavior", () => {
    newLabel("lcmp_legacy", [s0, s1]);
    newLabel("lcmp_legacy_partial", [s0, s1]);
    NarrationManagerStatic.allOpenedLabels = {
        lcmp_legacy: { biggestStep: 2, openCount: 1 },
        lcmp_legacy_partial: { biggestStep: 1, openCount: 1 },
    };

    expect(narration.queries.isLabelAlreadyCompleted("lcmp_legacy")).toBe(true);
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_legacy_partial")).toBe(false);
});

test("a legacy record gets a fingerprint once the label runs out of steps", async () => {
    newLabel("lcmp_legacy_upgrade", [s0, s1]);
    NarrationManagerStatic.allOpenedLabels = {
        lcmp_legacy_upgrade: { biggestStep: 1, openCount: 3 },
    };
    await playToEnd("lcmp_legacy_upgrade");

    expect(NarrationManagerStatic.allOpenedLabels.lcmp_legacy_upgrade).toEqual({
        biggestStep: 1,
        openCount: 4,
        completedFingerprint: expect.any(String),
    });
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_legacy_upgrade")).toBe(true);
});

test("a completion is restored by saves and undone by going back", async () => {
    const target = newLabel("lcmp_child", [s0, s1]);
    newLabel("lcmp_host", [
        async (props) => {
            await narration.call(target, props);
        },
        () => {
            narration.dialogue = "host end";
        },
    ]);

    await narration.call("lcmp_host", {}); // host calls the child: "s0"
    await narration.continue({}); // "s1"
    await narration.continue({}); // child runs out of steps, host resumes
    expect(narration.dialogue?.text).toBe("host end");
    expect(narration.queries.isLabelAlreadyCompleted(target)).toBe(true);

    const save = structuredClone(await Game.exportGameState());

    await stepHistory.back({});
    expect(narration.dialogue?.text).toBe("s1");
    expect(narration.queries.isLabelAlreadyCompleted(target)).toBe(false);

    Game.clear();
    expect(narration.queries.isLabelAlreadyCompleted(target)).toBe(false);
    await Game.restoreGameState(save);
    expect(narration.queries.isLabelAlreadyCompleted(target)).toBe(true);
});

test("a label with dynamic steps is completed without a version check", async () => {
    newLabel("lcmp_dynamic", () => (storage.flags.get("lcmp_flag") ? [s0] : [s0, s1]));
    await playToEnd("lcmp_dynamic");

    expect(NarrationManagerStatic.allOpenedLabels.lcmp_dynamic.completedFingerprint).toBe("error");
    storage.flags.set("lcmp_flag", true);
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_dynamic")).toBe(true);
});

test("unavailable step shas don't invalidate a completion", async () => {
    // the completed version has no usable sha
    const broken = newLabel("lcmp_no_sha", [s0, s1]);
    vi.spyOn(broken, "getStepSha").mockReturnValue("error");
    await playToEnd("lcmp_no_sha");
    expect(NarrationManagerStatic.allOpenedLabels.lcmp_no_sha.completedFingerprint).toBe("error");
    newLabel("lcmp_no_sha", [s0, s1Changed]);
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_no_sha")).toBe(true);

    // the current version has no usable sha
    newLabel("lcmp_no_sha_now", [s0, s1]);
    await playToEnd("lcmp_no_sha_now");
    const current = newLabel("lcmp_no_sha_now", [s0, s1Changed]);
    vi.spyOn(current, "getStepSha").mockReturnValue("error");
    expect(narration.queries.isLabelAlreadyCompleted("lcmp_no_sha_now")).toBe(true);
});

test("a completed label that is no longer registered is not completed", async () => {
    newLabel("lcmp_removed", [s0]);
    await playToEnd("lcmp_removed");
    RegisteredLabels.clear();

    expect(narration.queries.isLabelAlreadyCompleted("lcmp_removed")).toBe(false);
});

test("isCurrentLabelAlreadyCompleted reflects the current label", async () => {
    const label = newLabel("lcmp_current", [s0, s1]);

    expect(narration.queries.isCurrentLabelAlreadyCompleted).toBe(false);
    await playToEnd("lcmp_current");

    await narration.call(label, {});
    expect(narration.labels.current?.id).toBe("lcmp_current");
    expect(narration.queries.isCurrentLabelAlreadyCompleted).toBe(true);
});
