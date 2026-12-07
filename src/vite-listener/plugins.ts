import { canvas } from "@drincs/pixi-vn/canvas";
import type { ApplicationOptions } from "@drincs/pixi-vn/pixi.js";
import { PIXIVN_DEV_API_CANVAS_OPTIONS } from "../vite/costants";

/**
 * Sends a POST request to the development API endpoint with error handling.
 *
 * @param {string} endpoint - The API endpoint URL
 * @param {unknown} data - The data to send as JSON
 * @param {string} [dataName="data"] - Human-readable name of the data being sent (for logging)
 * @private
 */
async function sendToDevApi(
    endpoint: string,
    data: unknown,
    dataName: string = "data",
): Promise<void> {
    try {
        await fetch(endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
    } catch (error) {
        console.warn(`Failed to send ${dataName} to ${endpoint}:`, error);
    }
}

/**
 * Checks if the current runtime is Vite development mode.
 * Detects Vite dev client script injected in development.
 * Assumes default Vite client path starts with `/@vite/client`.
 *
 * @returns {boolean}
 * @public
 */
export function isViteDevelopmentMode(): boolean {
    if (typeof window === "undefined" || typeof document === "undefined") {
        return false;
    }

    return Boolean(document.querySelector('script[src^="/@vite/client"]'));
}

/**
 * Initializes Pixi VN development tools by syncing game state with the Vite dev server.
 * Sends the canvas options (the canvas size), if the canvas is initialized.
 *
 * The assets manifest, characters and labels are not sent: the Vite plugin reads them from its
 * `assetsManifest`, `characters`, `labels` and `content` options.
 *
 * **Note:** This function only operates in Vite development mode and is a no-op in production.
 *
 * **Call this function:** After the canvas is initialized, typically in your client-side
 * initialization code.
 *
 * @example
 * ```ts
 * // In your main game initialization file
 * import { setupPixivnViteData } from '@drincs/pixi-vn/vite-listener';
 *
 * await Promise.all([import("@/content")]);
 * // After game setup
 * await setupPixivnViteData();
 * ```
 *
 * @returns {Promise<void>}
 * @public
 */
export async function setupPixivnViteData(): Promise<void> {
    if (!isViteDevelopmentMode()) {
        return;
    }

    if (canvas.isInitialized) {
        try {
            const options: Partial<ApplicationOptions> = {
                height: canvas.app.screen.height,
                width: canvas.app.screen.width,
            };
            await sendToDevApi(PIXIVN_DEV_API_CANVAS_OPTIONS, options, "canvas options");
        } catch (error) {
            console.warn("Error collecting canvas options:", error);
        }
    }
}
