import type MediaInterface from "@sound/interfaces/MediaInterface";
import type SoundChannelsInterface from "@sound/interfaces/SoundChannelsInterface";
import type SoundGameState from "@sound/interfaces/SoundGameState";
import type { SoundPlayOptionsWithChannel } from "@sound/interfaces/SoundOptions";
import type SoundUnsavedInterface from "@sound/interfaces/SoundUnsavedInterface";

export interface SoundManagerInterface {
    /** Master volume in the range [0, 1]. */
    volumeAll: number;

    /**
     * The default channel alias used when playing a sound without specifying a
     * channel. Defaults to `"general"`.
     */
    defaultChannelAlias: string;

    /**
     * Plays a sound.
     * @param alias The media and sound (asset) alias reference.
     * @param options The options.
     * @returns The media instance (resolves immediately if already loaded).
     */
    play(alias: string, options?: SoundPlayOptionsWithChannel): Promise<MediaInterface>;
    play(
        mediaAlias: string,
        soundAlias: string,
        options?: SoundPlayOptionsWithChannel,
    ): Promise<MediaInterface>;

    /**
     * Find a tracked media instance by alias.
     */
    find(alias: string): MediaInterface | undefined;

    /**
     * Stop a tracked media instance and remove it from the manager.
     */
    stop(alias: string): void;

    /**
     * Pause a tracked media instance.
     */
    pause(alias: string): MediaInterface | undefined;

    /**
     * Resume a paused media instance.
     */
    resume(alias: string): MediaInterface | undefined;

    /** Duration in seconds of the loaded sound with the given alias. */
    duration(alias: string): number;

    /** Toggle mute on all sounds. Returns the new muted state. */
    toggleMuteAll(): boolean;
    /**
     * Whether all sounds are currently muted. Note that individual channels or media instances may still be muted or unmuted; this is just the global master mute state.
     */
    readonly muted: boolean;
    /** Mute all sounds. */
    muteAll(): this;
    /** Unmute all sounds. */
    unmuteAll(): this;
    /** Stop all sounds. */
    stopAll(): this;
    /** Pause all sounds. */
    pauseAll(): this;
    /** Resume all sounds. */
    resumeAll(): this;
    /**
     * Namespace for operations on unsaved / transient playback state (not tracked in save/export state).
     */
    readonly unsaved: SoundUnsavedInterface;

    /** Load one or more sound assets. */
    load(...alias: string[]): Promise<void>;
    /** Trigger background loading of one or more sound assets. */
    backgroundLoad(...alias: string[]): Promise<void>;
    /** Trigger background loading of a sound bundle. */
    backgroundLoadBundle(alias: string): Promise<void>;

    /** Stop all sounds and clear internal state. */
    clear(): void;

    /**
     * Namespace for operations on audio channels.
     */
    readonly channels: SoundChannelsInterface;

    /**
     * Export the current sound state, including currently playing sounds and their options, for saving or debugging purposes. This is not guaranteed to be stable across versions and may contain implementation details; it is not intended for use in general application code.
     */
    export(): SoundGameState;
    /**
     * Restore a sound state exported by {@link export}. This will stop any currently playing sounds and replace them with the sounds specified in the exported state. This is not guaranteed to be stable across versions and may contain implementation details; it is not intended for use in general application code.
     */
    restore(data: object): Promise<void>;
}
