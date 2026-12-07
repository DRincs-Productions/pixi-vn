import { defineConfig, type Options } from "tsup";

export default defineConfig((options) => {
    const sourcemap = Boolean(options.watch);
    const createConfig = (config: Options): Options => ({
        sourcemap,
        esbuildOptions(opts) {
            // Force-transpile private class fields/methods to WeakMaps.
            // Keeping es2022 target ensures useDefineForClassFields:true so arrow-function
            // class fields stay as native class fields (outside the constructor body),
            // avoiding the Babel super()-in-arrow-function error in CRA/react-scripts.
            opts.supported = {
                ...opts.supported,
                "class-private-field": false,
                "class-private-method": false,
                "class-private-accessor": false,
                "class-private-static-field": false,
                "class-private-static-method": false,
                "class-private-static-accessor": false,
            };
        },
        ...config,
    });

    return [
        createConfig({
            target: "es2022",
            entry: {
                core: "src/core/index.ts",
                worker: "src/worker/index.ts",
            },
            format: ["cjs", "esm"],
            dts: false,
            treeshake: true,
            clean: true,
            minify: true,
            bundle: true,
            skipNodeModulesBundle: false,
            outExtension({ format }) {
                return {
                    js: format === "esm" ? ".mjs" : ".cjs",
                };
            },
        }),
        createConfig({
            target: "es2022",
            entry: {
                "pixi/index": "src/pixi-js/index.ts",
                "pixi/node-polyfill": "src/pixi-js/node-polyfill.ts",
            },
            format: ["esm"],
            dts: false,
            splitting: false,
            clean: false,
            minify: true,
            bundle: true,
            // The Node.js polyfill is kept as a separate module so it is evaluated before pixi.js
            external: ["pixi.js", "./node-polyfill.js"],
        }),
        createConfig({
            target: "es2022",
            entry: {
                "pixi/browser": "src/pixi-js/browser.cts",
            },
            format: ["esm"],
            dts: false,
            splitting: false,
            clean: false,
            minify: true,
            bundle: true,
            noExternal: ["pixi.js"],
        }),
        createConfig({
            target: "es2022",
            entry: {
                narration: "src/narration/index.ts",
                history: "src/history/index.ts",
                storage: "src/storage/index.ts",
                filters: "src/filters/index.ts",
                tickers: "src/tickers/index.ts",
                canvas: "src/canvas/index.ts",
                sound: "src/sound/index.ts",
                characters: "src/characters/index.ts",
            },
            format: ["cjs", "esm"],
            dts: false,
            treeshake: true,
            clean: false,
            minify: true,
            bundle: true,
            skipNodeModulesBundle: false,
            external: [
                "@drincs/pixi-vn/core",
                "@drincs/pixi-vn/pixi.js",
                "@drincs/pixi-vn/worker",
                // submodules
                "@drincs/pixi-vn/filters",
                "@drincs/pixi-vn/tickers",
                // external dependencies
                "tone",
                "@pixi/devtools",
                "pixi-filters",
            ],
            outExtension({ format }) {
                return {
                    js: format === "esm" ? ".mjs" : ".cjs",
                };
            },
        }),
        createConfig({
            target: "es2022",
            entry: {
                motion: "src/motion/index.ts",
            },
            format: ["cjs", "esm"],
            dts: false,
            treeshake: true,
            clean: false,
            minify: true,
            bundle: true,
            skipNodeModulesBundle: false,
            external: [
                "@drincs/pixi-vn/core",
                "@drincs/pixi-vn/pixi.js",
                "@drincs/pixi-vn/worker",
                // submodules
                "@drincs/pixi-vn/narration",
                "@drincs/pixi-vn/history",
                "@drincs/pixi-vn/storage",
                "@drincs/pixi-vn/canvas",
                "@drincs/pixi-vn/sound",
                "@drincs/pixi-vn/characters",
                "@drincs/pixi-vn/tickers",
                // external dependencies
                "motion",
            ],
            outExtension({ format }) {
                return {
                    js: format === "esm" ? ".mjs" : ".cjs",
                };
            },
        }),
        createConfig({
            target: "es2022",
            entry: {
                animejs: "src/animejs/index.ts",
            },
            format: ["cjs", "esm"],
            dts: false,
            treeshake: true,
            clean: false,
            minify: true,
            bundle: true,
            skipNodeModulesBundle: false,
            external: [
                "@drincs/pixi-vn/core",
                "@drincs/pixi-vn/pixi.js",
                "@drincs/pixi-vn/worker",
                // submodules
                "@drincs/pixi-vn/narration",
                "@drincs/pixi-vn/history",
                "@drincs/pixi-vn/storage",
                "@drincs/pixi-vn/canvas",
                "@drincs/pixi-vn/sound",
                "@drincs/pixi-vn/characters",
                "@drincs/pixi-vn/tickers",
                // external dependencies
                "animejs",
            ],
            outExtension({ format }) {
                return {
                    js: format === "esm" ? ".mjs" : ".cjs",
                };
            },
        }),
        createConfig({
            target: "es2022",
            entry: {
                index: "src/index.ts",
                vite: "src/vite/index.ts",
                "vite-listener": "src/vite-listener/index.ts",
            },
            format: ["cjs", "esm"],
            dts: false,
            treeshake: true,
            clean: false,
            minify: true,
            bundle: true,
            skipNodeModulesBundle: false,
            external: [
                "@drincs/pixi-vn/core",
                "@drincs/pixi-vn/pixi.js",
                "@drincs/pixi-vn/worker",
                // submodules
                "@drincs/pixi-vn/narration",
                "@drincs/pixi-vn/history",
                "@drincs/pixi-vn/storage",
                "@drincs/pixi-vn/canvas",
                "@drincs/pixi-vn/sound",
                "@drincs/pixi-vn/characters",
                "@drincs/pixi-vn/filters",
                "@drincs/pixi-vn/tickers",
                // animation
                "@drincs/pixi-vn/motion",
                "@drincs/pixi-vn/animejs",
                // peer dep — must not be bundled
                "vite",
                "pixi-filters",
                "animejs",
            ],
            outExtension({ format }) {
                return {
                    js: format === "esm" ? ".mjs" : ".cjs",
                };
            },
        }),
        createConfig({
            target: "es2022",
            entry: {
                core: "src/core/index.ts",
                worker: "src/worker/index.ts",
                "pixi/index": "src/pixi-js/index.ts",
                narration: "src/narration/index.ts",
                history: "src/history/index.ts",
                storage: "src/storage/index.ts",
                canvas: "src/canvas/index.ts",
                sound: "src/sound/index.ts",
                characters: "src/characters/index.ts",
                filters: "src/filters/index.ts",
                tickers: "src/tickers/index.ts",
                motion: "src/motion/index.ts",
                animejs: "src/animejs/index.ts",
                index: "src/index.ts",
                vite: "src/vite/index.ts",
                "vite-listener": "src/vite-listener/index.ts",
            },
            format: ["cjs", "esm"],
            dts: { only: true },
            clean: false,
            external: [
                "pixi.js",
                "@drincs/pixi-vn/core",
                "@drincs/pixi-vn/pixi.js",
                "@drincs/pixi-vn/worker",
                "@drincs/pixi-vn/narration",
                "@drincs/pixi-vn/history",
                "@drincs/pixi-vn/storage",
                "@drincs/pixi-vn/canvas",
                "@drincs/pixi-vn/sound",
                "@drincs/pixi-vn/characters",
                "@drincs/pixi-vn/filters",
                "@drincs/pixi-vn/tickers",
                "@drincs/pixi-vn/motion",
                "@drincs/pixi-vn/animejs",
                "tone",
                "@pixi/devtools",
                "motion",
                "animejs",
                "pixi-filters",
                "vite",
            ],
        }),
    ];
});
