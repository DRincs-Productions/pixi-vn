import { default as PIXI } from "@drincs/pixi-vn/pixi.js";
import { logger } from "@utils/log-utility";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { canvas, ImageSprite, transitions } from "../src/canvas";
import { filters } from "../src/filters";
import { tickers } from "../src/tickers";
import { animateCall } from "./helpers/animate-call";

/**
 * Entrance transitions take `(target, props, priority)`, where `target` is the alias (also the asset) or
 * `{ alias, component }`; the `(alias, component, props, priority)` form is deprecated but still works.
 */
describe("transition target: (target, props, priority)", () => {
    const elements = new Map<string, any>();
    const sprite = () => new PIXI.Sprite(PIXI.Texture.WHITE) as any;
    const deprecationWarnings = () =>
        vi.mocked(logger.warn).mock.calls.filter((call) => String(call[0]).includes("is deprecated"));

    beforeEach(() => {
        // GlitchFilter draws its displacement texture; jsdom has no 2D canvas context.
        vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
            clearRect: () => {},
            fillRect: () => {},
            set fillStyle(_: unknown) {},
        } as unknown as CanvasRenderingContext2D);
        elements.clear();
        vi.spyOn(canvas, "find").mockImplementation((alias: string) => elements.get(alias));
        vi.spyOn(canvas, "editAlias").mockImplementation((from: string, to: string) => {
            elements.set(to, elements.get(from));
            elements.delete(from);
        });
        vi.spyOn(canvas, "add").mockImplementation((alias: string, element: any) => {
            elements.set(alias, element);
        });
        vi.spyOn(canvas, "copyCanvasElementProperty").mockImplementation(() => {});
        vi.spyOn(canvas, "animate").mockReturnValue({ id: "canvas-ticker" } as any);
        vi.spyOn(filters, "animate").mockReturnValue("filter-ticker");
        vi.spyOn(tickers, "transfer").mockImplementation(() => {});
        vi.spyOn(tickers, "completeOnStepEnd").mockImplementation(() => {});
        vi.spyOn(ImageSprite.prototype, "load").mockResolvedValue(undefined as any);
        vi.spyOn(logger, "warn").mockImplementation(() => {});
    });

    afterEach(() => vi.restoreAllMocks());

    // Runs first: the deprecation warning is logged once per module.
    test("the deprecated (alias, component, props, priority) form warns only once", async () => {
        await transitions.moveIn("liam", sprite(), { duration: 1 });
        await transitions.glitchIn("emma", sprite(), { duration: 1 });
        expect(deprecationWarnings()).toHaveLength(1);
    });

    test("the new form does not warn", async () => {
        vi.mocked(logger.warn).mockClear();
        await transitions.moveIn({ alias: "liam", component: sprite() }, { duration: 1 });
        await transitions.moveIn("emma", { duration: 1 });
        await transitions.moveIn("noah");
        expect(deprecationWarnings()).toHaveLength(0);
    });

    test("{ alias, component } shows the component under the alias, with the props from the 2nd argument", async () => {
        const liam = sprite();
        await transitions.moveIn({ alias: "liam", component: liam }, { id: "intro - moveIn - liam enters", duration: 0.5 }, 3);
        expect(vi.mocked(canvas.add).mock.calls[0].slice(0, 2)).toEqual(["liam", liam]);
        const call = animateCall(vi.mocked(canvas.animate).mock.calls[0]);
        expect(call.target).toBe("liam");
        expect(call.options).toMatchObject({ id: "intro - moveIn - liam enters", duration: 0.5 });
        expect(call.priority).toBe(3);
    });

    test("a string target is both the alias and the asset", async () => {
        await transitions.moveIn("liam", { duration: 0.5 });
        const [alias, element] = vi.mocked(canvas.add).mock.calls[0];
        expect(alias).toBe("liam");
        expect(element).toBeInstanceOf(ImageSprite);
        expect((element as any).textureAlias).toBe("liam");
        expect(animateCall(vi.mocked(canvas.animate).mock.calls[0]).options).toMatchObject({ duration: 0.5 });
    });

    test("{ alias } without a component uses the alias as the asset", async () => {
        await transitions.showWithDissolve({ alias: "liam" }, { duration: 0.5 });
        const element = vi.mocked(canvas.add).mock.calls[0][1];
        expect((element as any).textureAlias).toBe("liam");
    });

    test("{ alias, component } with an asset alias", async () => {
        await transitions.showWithDissolve({ alias: "liam", component: "liam-smile" }, { duration: 0.5 });
        const [alias, element] = vi.mocked(canvas.add).mock.calls[0];
        expect(alias).toBe("liam");
        expect((element as any).textureAlias).toBe("liam-smile");
    });

    test("the deprecated form still accepts an asset alias, a canvas element and { value, options }", async () => {
        await transitions.showWithDissolve("a", "liam-smile", { duration: 0.5 });
        expect((vi.mocked(canvas.add).mock.calls[0][1] as any).textureAlias).toBe("liam-smile");

        const element = sprite();
        await transitions.showWithDissolve("b", element, { duration: 0.5 });
        expect(vi.mocked(canvas.add).mock.calls[1].slice(0, 2)).toEqual(["b", element]);

        await transitions.showWithDissolve("c", { value: "liam-smile", options: { x: 42 } }, { duration: 0.5 });
        const withOptions = vi.mocked(canvas.add).mock.calls[2][1] as any;
        expect(withOptions.textureAlias).toBe("liam-smile");
        expect(withOptions.x).toBe(42);

        // (alias, undefined, props): the props are still the 3rd argument.
        await transitions.showWithDissolve("d", undefined, { id: "third" });
        const lastAnimate = vi.mocked(canvas.animate).mock.calls.at(-1)!;
        expect(animateCall(lastAnimate).options).toMatchObject({ id: "third" });
    });

    test.each([
        ["moveIn", (...args: any[]) => (transitions.moveIn as any)(...args)],
        ["zoomIn", (...args: any[]) => (transitions.zoomIn as any)(...args)],
        ["pushIn", (...args: any[]) => (transitions.pushIn as any)(...args)],
        ["showWithFade", (...args: any[]) => (transitions.showWithFade as any)(...args)],
    ])("%s: the old and new forms produce the same canvas.animate calls", async (_name, run) => {
        const props = { duration: 0.7, delay: 0.1 };
        elements.set("liam", sprite());
        await run({ alias: "liam", component: sprite() }, props);
        const fromNew = vi.mocked(canvas.animate).mock.calls.map((call) => animateCall(call));

        vi.mocked(canvas.animate).mockClear();
        elements.clear();
        elements.set("liam", sprite());
        await run("liam", sprite(), props);
        const fromOld = vi.mocked(canvas.animate).mock.calls.map((call) => animateCall(call));

        expect(fromNew.length).toBeGreaterThan(0);
        expect(fromNew).toEqual(fromOld);
    });

    test("glitchIn: the id in the 2nd argument reaches the filter animations", async () => {
        await transitions.glitchIn({ alias: "owl", component: sprite() }, { id: "intro - glitchIn - owl appears" });
        const ids = vi.mocked(filters.animate).mock.calls.map((call) => (call[3] as any).id);
        expect(ids).toEqual(["intro - glitchIn - owl appears", "intro - glitchIn - owl appears (rgb split)"]);
    });

    test.each([
        ["showWithDissolve", { duration: 1 }],
        ["showWithFade", { duration: 1 }],
        ["moveIn", { animateOldComponentOut: true, motionBlur: true }],
        ["zoomIn", { animateOldComponentOut: true }],
        ["pushIn", { animateOldComponentOut: true }],
        ["wipeIn", {}],
        ["blurIn", {}],
        ["flashIn", {}],
        ["glitchIn", {}],
        ["tvIn", {}],
    ] as const)("%s replacing an element: one animation has the id, the others a derived one", async (name, extra) => {
        const id = "intro - test - liam";
        elements.set("liam", sprite());
        vi.mocked(canvas.animate).mockImplementation((() => ({ id: `t${Math.random()}` })) as any);
        let n = 0;
        vi.mocked(filters.animate).mockImplementation(() => `f${n++}`);
        await (transitions[name] as any)({ alias: "liam", component: sprite() }, { id, ...extra });
        const ids = [
            ...vi.mocked(canvas.animate).mock.calls.map((call) => animateCall(call).options.id),
            ...vi.mocked(filters.animate).mock.calls.map((call) => (call[3] as any)?.id),
        ].filter((value) => value !== undefined);
        expect(ids.filter((value) => value === id)).toHaveLength(1);
        expect(new Set(ids).size).toBe(ids.length);
        for (const value of ids) {
            expect(value === id || String(value).startsWith(`${id} (`)).toBe(true);
        }
        expect(ids).toContain(`${id} (old out)`);
    });
});
