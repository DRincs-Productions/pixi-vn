import Sprite, { setMemorySprite } from "@canvas/components/Sprite";
import { default as RegisteredCanvasComponents } from "@canvas/decorators/canvas-element-decorator";
import type { transitions } from "@canvas/functions/canvas-transition";
import { addImage } from "@canvas/functions/image-utility";
import { getTexture } from "@canvas/functions/texture-utility";
import type AssetMemory from "@canvas/interfaces/AssetMemory";
import type { ImageSpriteOptions } from "@canvas/interfaces/canvas-options";
import type ImageSpriteMemory from "@canvas/interfaces/memory/ImageSpriteMemory";
import type SpriteMemory from "@canvas/interfaces/memory/SpriteMemory";
import { CANVAS_IMAGE_ID } from "@constants";
import { GameUnifier, PixiError } from "@drincs/pixi-vn/core";
import type { Texture, TextureSource, TextureSourceLike } from "@drincs/pixi-vn/pixi.js";
import { default as PIXI } from "@drincs/pixi-vn/pixi.js";
import { logger } from "@utils/log-utility";

/**
 * This class is a extension of the {@link Sprite} class, it has the same properties and methods,
 * but it has some features that make texture management easier.
 * You need to use {@link load} to show the image in the canvas.
 * This class is used for functions like {@link addImage} and {@link transitions.showWithDissolve}.
 * @example
 * ```ts
 * Assets.add({ alias: "eggHead", src: "https://pixijs.com/assets/eggHead.png" });
 *
 * const alien = new ImageSprite({ anchor: 0.5, x: 100, y: 100 }, "eggHead");
 * await alien.load();
 * canvas.add("alien", alien);
 * ```
 * @example
 * ```ts
 * Assets.add({ alias: "eggHead", src: "https://pixijs.com/assets/eggHead.png" });
 *
 * // the alias of the component is also the alias of the asset
 * const eggHead = addImage("eggHead", { anchor: 0.5, x: 100, y: 100 });
 * await eggHead.load();
 * // a different alias for the component
 * const alien = addImage("alien", "eggHead", { anchor: 0.5, x: 300, y: 100 });
 * await alien.load();
 * ```
 */
export default class ImageSprite<
    Memory extends ImageSpriteMemory = ImageSpriteMemory,
> extends Sprite<Memory> {
    private _textureAlias?: string;
    protected get textureAlias() {
        if (this._textureAlias) {
            return this._textureAlias;
        }
        return this.texture.source.label;
    }
    readonly pixivnId: string = CANVAS_IMAGE_ID;
    /**
     * @param options The options for the component.
     * @param textureAlias The URL or path. If you have initialized the "asset matrix", you can use the alias of the texture.
     */
    constructor(
        options?: ImageSpriteOptions | Omit<Texture, "on"> | undefined,
        textureAlias?: string,
    ) {
        super(options);
        if (textureAlias) {
            this._textureAlias = textureAlias;
        }
    }
    override get memory(): ImageSpriteMemory {
        return {
            ...super.memory,
            pixivnId: this.pixivnId,
            loadIsStarted: this._loadIsStarted,
        };
    }
    override async setMemory(memory: Memory | SpriteMemory): Promise<void> {
        let textureData: AssetMemory | undefined;
        if ("textureData" in memory && memory.textureData) {
            textureData = memory.textureData;
        }
        if ("assetsData" in memory) {
            if (Array.isArray(memory.assetsData) && memory.assetsData.length > 0) {
                textureData = memory.assetsData[0];
            }
        }
        if (textureData) {
            if (textureData.alias) {
                this._textureAlias = textureData.alias;
            }
        }
        await setMemoryImageSprite(this, memory);
        this.reloadPosition();
    }
    static override from(source: Texture | TextureSourceLike, skipCache?: boolean) {
        const sprite = PIXI.Sprite.from(source, skipCache);
        const mySprite = new ImageSprite();
        mySprite.texture = sprite.texture;
        return mySprite;
    }
    private _loadIsStarted: boolean = false;
    get loadIsStarted() {
        return this._loadIsStarted;
    }
    /**
     * Load the image from the link and set the texture of the sprite.
     * @returns A promise that resolves when the image is loaded.
     */
    async load() {
        this._loadIsStarted = true;
        return getTexture(this.textureAlias)
            .then((texture) => {
                this._loadIsStarted = false;
                if (texture) {
                    this.texture = texture;
                }
            })
            .catch((e) => {
                this._loadIsStarted = false;
                logger.error("Error into ImageSprite.load()");
                e = new PixiError(
                    "unregistered_asset",
                    `Error loading image ${this.textureAlias}`,
                    "canvas",
                    { ...this.memory, label: this.textureAlias },
                    this,
                );
                GameUnifier.runOnError(e, {});
            });
    }

    override set texture(value: Texture<TextureSource<any>>) {
        super.texture = value;
        this.reloadPosition();
    }
    override get texture(): Texture<TextureSource<any>> {
        return super.texture;
    }

    /**
     * Check if the texture is empty.
     * @returns A boolean that is true if the texture is empty.
     */
    get haveEmptyTexture() {
        return this.texture._source.label === "EMPTY";
    }
}
RegisteredCanvasComponents.add<ImageSpriteMemory, typeof ImageSprite>(ImageSprite, {
    name: CANVAS_IMAGE_ID,
    copyProperty: async (component, source) => {
        await setMemoryImageSprite(component as ImageSprite, source, { ignoreTexture: true });
    },
});

export async function setMemoryImageSprite(
    element: ImageSprite,
    memory: Partial<ImageSpriteMemory>,
    options?: {
        ignoreTexture?: boolean;
    },
) {
    return await setMemorySprite(element, memory, {
        half: async () => {
            if ("loadIsStarted" in memory && memory.loadIsStarted) {
                await element.load();
            }
        },
        ignoreTexture: options?.ignoreTexture,
    });
}
