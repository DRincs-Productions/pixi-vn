import type { MediaMemory } from "@sound/interfaces/MediaInterface";
import type SoundOptions from "@sound/interfaces/SoundOptions";
import type { SoundPlayOptions } from "@sound/interfaces/SoundOptions";
import type { SoundFilterMemory } from "@sound/utils/filter-utility";

export interface ExportedSound {
    /**
     * Options of a legacy save: `speed` and `muted` are the pre-v1.10.0 names of `playbackRate` and `mute`.
     */
    options: SoundOptions & { speed?: number; muted?: boolean };
    filters?: SoundFilterMemory[];
}

export interface SoundPlay {
    stepIndex: number;
    paused: boolean;
    options?: SoundPlayOptions | string;
}

export interface ExportedSoundPlay extends SoundPlay {
    sound: ExportedSound;
}

/**
 * Interface exported sounds
 */
export default interface SoundGameState {
    /**
     * @deprecated
     */
    soundsPlaying?: { [key: string]: ExportedSoundPlay };
    mediaInstances: {
        [key: string]: {
            channelAlias: string;
            soundAlias: string;
            stepCounter: number;
            options: MediaMemory & {
                filters?: SoundFilterMemory[];
                delay?: number;
            };
            /**
             * @deprecated Use options.paused instead.
             */
            paused?: boolean;
        };
    };
}
