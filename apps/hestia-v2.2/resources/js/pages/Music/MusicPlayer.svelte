<script lang="ts">
    void [CircleGaugeIcon, MusicIcon, PauseIcon, PlayIcon, RepeatIcon, Repeat1Icon, ShuffleIcon, SkipBackIcon, SkipForwardIcon, Volume2Icon, VolumeXIcon, Avatar, unloadSongIfCurrentlyPlaying, loadSong];

    import { router } from '@inertiajs/svelte';
    import CircleGaugeIcon from '@lucide/svelte/icons/circle-gauge';
    import MusicIcon from '@lucide/svelte/icons/music';
    import PauseIcon from '@lucide/svelte/icons/pause';
    import PlayIcon from '@lucide/svelte/icons/play';
    import RepeatIcon from '@lucide/svelte/icons/repeat';
    import Repeat1Icon from '@lucide/svelte/icons/repeat-1';
    import ShuffleIcon from '@lucide/svelte/icons/shuffle';
    import SkipBackIcon from '@lucide/svelte/icons/skip-back';
    import SkipForwardIcon from '@lucide/svelte/icons/skip-forward';
    import Volume2Icon from '@lucide/svelte/icons/volume-2';
    import VolumeXIcon from '@lucide/svelte/icons/volume-x';
    import { onMount, untrack } from 'svelte';
    import { tick } from 'svelte';
    import SettingController from '@/actions/App/Http/Controllers/SettingController';
    import * as Avatar from '@/components/ui/avatar';
    import { Button } from '@/components/ui/button';
    import { Slider } from '@/components/ui/slider';
    import type { MusicItem } from '@/lib/types/music';

    interface MusicSettings {
        defaultVolume: number;
        defaultRepeat: string;
        defaultShuffle: boolean;
        defaultSpeed: number;
        lastPlayingSongUid: string | null;
    }

    const { songs, musicSettings } = $props<{ songs: MusicItem[]; musicSettings: MusicSettings | null }>();

    let audio: HTMLAudioElement | null = $state(null);
    let currentSong: MusicItem | null = $state(null);
    let currentTime = $state(0);
    let duration = $state(0);
    let paused = $state(true);
    let volume = $state(untrack(() => (musicSettings?.defaultVolume ?? 100) / 100));
    let muted = $state(false);
    let playbackRate = $state(untrack(() => musicSettings?.defaultSpeed ?? 1.0));
    let repeatMode = $state<'one' | 'all'>(untrack(() => (musicSettings?.defaultRepeat as 'one' | 'all') ?? 'one'));
    let shuffle = $state(untrack(() => musicSettings?.defaultShuffle ?? false));
    let isSeeking = $state(false);

    // region --- Playback ---------------------------------------------------------------------------------------------
    export async function unloadSongIfCurrentlyPlaying(songUid?: string) {
        if (!songUid || currentSong?.uid !== songUid) {
            return;
        }

        currentSong = null;
        await tick();
    }

    export async function loadSong(song: MusicItem) {
        currentSong = song;
        await tick();
        updateMediaSession();
    }

    export async function playSong() {
        await tick();
        audio?.play().catch((error) => {
            console.error('Audio playback failed:', error);
        });

        updateSetting('last_playing_song_uid', currentSong?.uid);
    }

    function handleLoadedMetadata() {
        if (!audio) {
            return;
        }

        duration = audio.duration;
        paused = audio.paused;
        syncVolume();
        syncPlaybackRate();
    }

    function updatePlaybackState(state: 'playing' | 'paused') {
        if ('mediaSession' in navigator) {
            navigator.mediaSession.playbackState = state;
        }
    }

    function syncPlaybackRate() {
        if (!audio) {
            return;
        }

        audio.playbackRate = playbackRate;
        audio.preservesPitch = false;
    }

    function syncVolume() {
        if (!audio) {
            return;
        }

        audio.volume = volume;
        muted = volume === 0;
    }

    function handleTimeUpdate() {
        if (!audio || isSeeking) {
            return;
        }

        currentTime = audio.currentTime;
    }

    function handleEnded() {
        if (!audio || !currentSong) {
            return;
        }

        if (repeatMode === 'one') {
            audio.currentTime = 0;
            audio.play();
        } else {
            playNext();
        }
    }

    // endregion

    // region --- Playback Controls ------------------------------------------------------------------------------------
    function playNext() {
        if (!currentSong || songs.length === 0) {
            return;
        }

        if (shuffle && songs.length > 1) {
            const others = songs.filter((s: MusicItem) => s.uid !== currentSong!.uid);
            currentSong = others[Math.floor(Math.random() * others.length)];
        } else {
            const index = songs.findIndex((s: MusicItem) => s.uid === currentSong!.uid);
            currentSong = songs[(index + 1) % songs.length];
        }

        updateMediaSession();
        updateSetting('last_playing_song_uid', currentSong?.uid);
        playSong();
    }

    function playPrevious() {
        if (!currentSong || songs.length === 0) {
            return;
        }

        if (audio && currentTime > 1) {
            audio.currentTime = 0;

            return;
        }

        if (shuffle && songs.length > 1) {
            const others = songs.filter((s: MusicItem) => s.uid !== currentSong!.uid);
            currentSong = others[Math.floor(Math.random() * others.length)];
        } else {
            const index = songs.findIndex((s: MusicItem) => s.uid === currentSong!.uid);
            currentSong = songs[(index - 1 + songs.length) % songs.length];
        }

        updateMediaSession();
        updateSetting('last_playing_song_uid', currentSong?.uid);
        playSong();
    }

    function togglePlay() {
        if (!audio) {
            return;
        }

        if (paused) {
            audio.play();
        } else {
            audio.pause();
        }
    }

    onMount(() => {
        function handleKeydown(e: KeyboardEvent) {
            const target = e.target as HTMLElement;

            if (e.code === 'Space' && target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') {
                e.preventDefault();
                togglePlay();
            }
        }

        window.addEventListener('keydown', handleKeydown);

        return () => window.removeEventListener('keydown', handleKeydown);
    });

    // endregion

    // region --- Modifiers --------------------------------------------------------------------------------------------
    function toggleRepeat() {
        repeatMode = repeatMode === 'one' ? 'all' : 'one';
        updateSetting('default_repeat', repeatMode);
    }

    function toggleShuffle() {
        shuffle = !shuffle;
        updateSetting('default_shuffle', shuffle);
    }

    // endregion

    // region --- Seeking ----------------------------------------------------------------------------------------------
    function handleSeekStart() {
        isSeeking = true;
    }

    function handleSeekChange(value: number) {
        const newTime = value;

        if (!isFinite(newTime)) {
            return;
        }

        currentTime = newTime;
    }

    function handleSeekCommit(value: number) {
        if (!audio) {
            return;
        }

        const newTime = value;

        if (!isFinite(newTime)) {
            return;
        }

        currentTime = newTime;
        audio.currentTime = newTime;
        isSeeking = false;
    }

    function formatTime(seconds: number) {
        if (!isFinite(seconds) || seconds < 0) {
            return '0:00';
        }

        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60)
            .toString()
            .padStart(2, '0');

        return `${m}:${s}`;
    }

    // endregion

    // region --- Music Settings ---------------------------------------------------------------------------------------
    const settingTimers = new Map<string, ReturnType<typeof setTimeout>>();

    function updateSetting(key: string, value: string | number | boolean | null | undefined, debounce = 0): void {
        if (debounce > 0) {
            clearTimeout(settingTimers.get(key));
            settingTimers.set(key, setTimeout(() => {
                settingTimers.delete(key);
                postSetting(key, value);
            }, debounce));
            return;
        }

        postSetting(key, value);
    }

    function postSetting(key: string, value: string | number | boolean | null | undefined): void {
        router.post(
            SettingController.update().url,
            {
                group: 'music',
                key: key,
                value: value,
            },
            {
                preserveState: true,
                preserveScroll: true,
            }
        );
    }

    // endregion

    // region --- Media Session ----------------------------------------------------------------------------------------
    function updateMediaSession() {
        if (!currentSong || !('mediaSession' in navigator)) {
            return;
        }

        navigator.mediaSession.metadata = new MediaMetadata({
            title: currentSong.title,
            artist: currentSong.metadata?.artist || 'Unknown Artist',
            artwork: currentSong.uid
                ? [
                    { src: `/thumbs/${currentSong.uid}`, sizes: '96x96', type: 'image/avif' },
                    { src: `/thumbs/${currentSong.uid}`, sizes: '128x128', type: 'image/avif' },
                    { src: `/thumbs/${currentSong.uid}`, sizes: '192x192', type: 'image/avif' },
                    { src: `/thumbs/${currentSong.uid}`, sizes: '256x256', type: 'image/avif' },
                    { src: `/thumbs/${currentSong.uid}`, sizes: '384x384', type: 'image/avif' },
                    { src: `/thumbs/${currentSong.uid}`, sizes: '512x512', type: 'image/avif' }
                ]
                : []
        });
    }

    onMount(() => {
        // Set up Media Session action handlers
        if ('mediaSession' in navigator) {
            navigator.mediaSession.setActionHandler('play', () => {
                audio?.play();
            });

            navigator.mediaSession.setActionHandler('pause', () => {
                audio?.pause();
            });

            navigator.mediaSession.setActionHandler('previoustrack', () => {
                playPrevious();
            });

            navigator.mediaSession.setActionHandler('nexttrack', () => {
                playNext();
            });

            navigator.mediaSession.setActionHandler('seekbackward', (details) => {
                if (!audio) {
                    return;
                }

                audio.currentTime = Math.max(audio.currentTime - (details.seekOffset || 10), 0);
            });

            navigator.mediaSession.setActionHandler('seekforward', (details) => {
                if (!audio) {
                    return;
                }

                audio.currentTime = Math.min(audio.currentTime + (details.seekOffset || 10), audio.duration);
            });

            navigator.mediaSession.setActionHandler('seekto', (details) => {
                if (!audio || details.seekTime === null || details.seekTime === undefined) {
                    return;
                }

                audio.currentTime = details.seekTime;
            });
        }
    });

    // endregion
</script>

{#if currentSong}
    <audio
        bind:this={audio}
        src={`/files/${currentSong.uid}/stream`}
        onloadedmetadata={handleLoadedMetadata}
        ontimeupdate={handleTimeUpdate}
        onended={handleEnded}
        onplay={() => {
            paused = false;
            updatePlaybackState('playing');
        }}
        onpause={() => {
            paused = true;
            updatePlaybackState('paused');
        }}
        onvolumechange={() => (volume = audio?.volume ?? 1)}
        class="hidden"
    ></audio>
{/if}

<div class="p-6 flex flex-col relative h-full border border-border shrink-0 w-full">

    <!-- Background Album Cover -->
    {#if currentSong}
        <div class="absolute inset-0 z-0 overflow-hidden h-full">
            <img src={`/thumbs/${currentSong?.uid}`} alt="background"
                 class="w-full h-full object-cover opacity-10" />
            <div class="absolute inset-0 backdrop-blur-lg overflow-hidden"></div>
        </div>
    {/if}

    <div class="z-10 flex flex-col gap-6">

        <!-- Album Cover -->
        <div class="aspect-square">
            <Avatar.Root class="size-full rounded-xl">
                <Avatar.Image src={currentSong?.thumbUrl} alt={currentSong?.title} class="rounded-xl" />
                <Avatar.Fallback>
                    <MusicIcon class="size-24" />
                </Avatar.Fallback>
            </Avatar.Root>
        </div>

        <!-- Title -->
        <span class="truncate w-full">{currentSong?.title ?? 'No song selected'}</span>

        <!-- Artist -->
        <span class="truncate text-text-muted w-full">{currentSong?.artist ?? '-'}</span>

        <!-- Volume -->
        <div class="flex items-center gap-4 w-full">
            {#if muted}
                <VolumeXIcon class="size-5! shrink-0" />
            {:else}
                <Volume2Icon class="size-5! shrink-0" />
            {/if}
            <Slider
                type="single"
                bind:value={volume}
                min={0}
                max={1}
                step={0.1}
                onValueChange={syncVolume}
                onValueCommit={() => updateSetting('default_volume', Math.round(volume * 100), 500)}
            />
            <span>{(volume * 100).toFixed(0)}%</span>
        </div>

        <!-- Speed -->
        <div class="flex items-center gap-4 w-full">
            <CircleGaugeIcon class="size-5! shrink-0" />
            <Slider
                type="single"
                bind:value={playbackRate}
                min={0.7}
                max={1.3}
                step={0.05}
                onValueChange={syncPlaybackRate}
                onValueCommit={() => updateSetting('default_speed', playbackRate, 500)}
            />
            <span>{playbackRate.toFixed(2)}</span>
        </div>

        <!-- Progress Bar -->
        <div class="flex items-center gap-4 w-full">
            {#if paused}
                <PlayIcon class="size-5! shrink-0" />
            {:else}
                <PauseIcon class="size-5! shrink-0" />
            {/if}
            <div class="grow min-w-0" role="presentation" onpointerdown={handleSeekStart}>
                <Slider
                    type="single"
                    bind:value={currentTime}
                    max={duration}
                    step={1}
                    onValueChange={handleSeekChange}
                    onValueCommit={handleSeekCommit}
                />
            </div>
            <span class="w-8 text-right shrink-0">{formatTime(duration)}</span>
        </div>

        <!-- Playback Controls -->
        <div class="flex items-center justify-between gap-4">

            <!-- Shuffle -->
            <Button variant="secondary" size="icon-lg" class="rounded-full opacity-{shuffle ? '100' : '50'}"
                    onclick={toggleShuffle}>
                <ShuffleIcon />
            </Button>

            <!-- Previous -->
            <Button variant="secondary" size="icon-lg" class="rounded-full" onclick={playPrevious}>
                <SkipBackIcon />
            </Button>

            <!-- Play/Pause -->
            <Button variant="secondary" size="icon-lg" class="rounded-full h-16 w-16" onclick={togglePlay}>
                {#if paused}
                    <PlayIcon class="size-8" />
                {:else}
                    <PauseIcon class="size-8" />
                {/if}
            </Button>

            <!-- Next -->
            <Button variant="secondary" size="icon-lg" class="rounded-full" onclick={playNext}>
                <SkipForwardIcon />
            </Button>

            <!-- Repeat -->
            <Button variant="secondary" size="icon-lg" class="rounded-full" onclick={toggleRepeat}>
                {#if repeatMode === 'one'}
                    <Repeat1Icon />
                {:else}
                    <RepeatIcon />
                {/if}
            </Button>
        </div>
    </div>
</div>
