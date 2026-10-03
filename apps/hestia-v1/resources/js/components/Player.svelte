<script lang="ts">
    import { router } from '@inertiajs/svelte';

    void [
        CircleGaugeIcon,
        MusicIcon,
        PauseIcon,
        PlayIcon,
        RepeatIcon,
        Repeat1Icon,
        ShuffleIcon,
        SkipBackIcon,
        SkipForwardIcon,
        Volume2Icon,
        VolumeXIcon,
        DropdownMenu,
        unloadSongIfCurrentlyPlaying,
        loadSong
    ];

    import { onMount } from 'svelte';
    import { tick } from 'svelte';

    import { Button } from '@/components/ui/button';
    import * as DropdownMenu from '@/components/ui/dropdown-menu';
    import { Slider } from '@/components/ui/slider';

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

    import type { MusicItem } from '@/lib/types/music';
    import UserIcon from '@lucide/svelte/icons/user';
    import * as Detail from '@/components/ui/detail';

    interface MusicPreferences {
        musicDefaultVolume: number;
        musicDefaultRepeat: string;
        musicDefaultShuffle: boolean;
        musicDefaultSpeed: number;
        musicLastPlayingSongUid: string | null;
    }

    const { songs, musicPreferences } = $props<{ songs: MusicItem[]; musicPreferences: MusicPreferences | null }>();

    let audio: HTMLAudioElement | null = $state(null);
    let currentSong: MusicItem | null = $state(null);
    let currentTime = $state(0);
    let duration = $state(0);
    let paused = $state(true);
    let volume = $state((musicPreferences?.musicDefaultVolume ?? 100) / 100);
    let muted = $state(false);
    let playbackRate = $state(musicPreferences?.musicDefaultSpeed ?? 1.0);
    let repeatMode = $state<'one' | 'all'>((musicPreferences?.musicDefaultRepeat as 'one' | 'all') ?? 'one');
    let shuffle = $state(musicPreferences?.musicDefaultShuffle ?? false);
    let isSeeking = $state(false);

    export async function unloadSongIfCurrentlyPlaying(songUid?: string) {
        if (!songUid || currentSong?.uid !== songUid) return;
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
        audio?.play().catch(() => {
        });

        updatePreferenceMusicLastPlayingSongUid();
    }

    function updatePreference(key: string, value: unknown): void {
        router.post('/preferences/update', { key, value }, {
            preserveState: true,
            preserveScroll: true,
            onError: console.error
        });
    }

    function updatePreferenceMusicLastPlayingSongUid(): void {
        if (!currentSong) return;

        router.post(
            '/preferences/update',
            {
                key: 'music_last_playing_song_uid',
                value: currentSong.uid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onError: console.error
            }
        );
    }

    function updateMediaSession() {
        if (!currentSong || !('mediaSession' in navigator)) {
            return;
        }

        navigator.mediaSession.metadata = new MediaMetadata({
            title: currentSong.name,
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

    function updatePlaybackState(state: 'playing' | 'paused') {
        if ('mediaSession' in navigator) {
            navigator.mediaSession.playbackState = state;
        }
    }

    function syncPlaybackRate() {
        if (!audio) return;
        audio.playbackRate = playbackRate;
        audio.preservesPitch = false;
    }

    function syncVolume() {
        if (!audio) return;
        audio.volume = volume;
        muted = volume === 0;
    }

    function handleLoadedMetadata() {
        if (!audio) return;
        duration = audio.duration;
        paused = audio.paused;
        syncVolume();
        syncPlaybackRate();
    }

    function handleTimeUpdate() {
        if (!audio || isSeeking) return;
        currentTime = audio.currentTime;
    }

    function handleEnded() {
        if (!audio || !currentSong) return;

        if (repeatMode === 'one') {
            audio.currentTime = 0;
            audio.play();
        } else {
            playNext();
        }
    }

    function handleSeekStart() {
        isSeeking = true;
    }

    function handleSeekChange(value: number) {
        const newTime = value;
        if (!isFinite(newTime)) return;
        currentTime = newTime;
    }

    function handleSeekCommit(value: number) {
        if (!audio) return;
        const newTime = value;
        if (!isFinite(newTime)) return;
        currentTime = newTime;
        audio.currentTime = newTime;
        isSeeking = false;
    }

    function playNext() {
        if (!currentSong || songs.length === 0) return;

        if (shuffle && songs.length > 1) {
            const others = songs.filter((s: MusicItem) => s.uid !== currentSong!.uid);
            currentSong = others[Math.floor(Math.random() * others.length)];
        } else {
            const index = songs.findIndex((s: MusicItem) => s.uid === currentSong!.uid);
            currentSong = songs[(index + 1) % songs.length];
        }

        updateMediaSession();
        updatePreferenceMusicLastPlayingSongUid();
        playSong();
    }

    function playPrevious() {
        if (!currentSong || songs.length === 0) return;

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
        updatePreferenceMusicLastPlayingSongUid();
        playSong();
    }

    function togglePlay() {
        if (!audio) return;
        paused ? audio.play() : audio.pause();
    }

    function toggleRepeat() {
        repeatMode = repeatMode === 'one' ? 'all' : 'one';
        updatePreference('music_default_repeat', repeatMode);
    }

    function toggleShuffle() {
        shuffle = !shuffle;
        updatePreference('music_default_shuffle', shuffle);
    }

    function formatTime(seconds: number) {
        if (!isFinite(seconds) || seconds < 0) return '0:00';
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60)
            .toString()
            .padStart(2, '0');
        return `${m}:${s}`;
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
                if (!audio) return;
                audio.currentTime = Math.max(audio.currentTime - (details.seekOffset || 10), 0);
            });

            navigator.mediaSession.setActionHandler('seekforward', (details) => {
                if (!audio) return;
                audio.currentTime = Math.min(audio.currentTime + (details.seekOffset || 10), audio.duration);
            });

            navigator.mediaSession.setActionHandler('seekto', (details) => {
                if (!audio || details.seekTime === null || details.seekTime === undefined) return;
                audio.currentTime = details.seekTime;
            });
        }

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

<div
    class="relative px-4 py-4 2xl:p-8 2xl:pr-12 z-0 transition-all duration-300 2xl:mx-0 2xl:mb-0 overflow-hidden w-full">
    <!-- Background Image (Mobile Only) -->
    {#if currentSong}
        <div class="absolute inset-0 z-0 overflow-hidden">
            <img src={`/thumbs/${currentSong?.uid}`} alt="background" class="w-full h-full object-cover opacity-20 rounded-b-4xl 2xl:rounded-br-4xl" />
            <div class="absolute inset-0 backdrop-blur-xs overflow-hidden"></div>
        </div>
    {/if}

    <div class="relative z-20 flex items-center justify-start gap-4 2xl:gap-8">

        <!-- Photo -->
        <div class="hidden 2xl:block">
            <Detail.Preview
                size="music-player"
                aspectRatio="aspect-square"
                src={`/thumbs/${currentSong?.uid}`}
                alt="song cover"
                backgroundIcon={MusicIcon}
            />
        </div>

        <div class="flex flex-col items-center justify-start gap-6 2xl:gap-4 flex-grow w-full 2xl:pb-4">
            <div class="flex items-center justify-start gap-4 flex-grow w-full">

                <!-- Cover/Title/Artist -->
                <div class="flex items-center gap-4 w-full justify-between flex-shrink-0">
                    {#if currentSong}
                        <img
                            src={`/thumbs/${currentSong.uid}`}
                            alt="song cover"
                            class="h-16 w-16 2xl:w-36 2xl:h-36 flex-shrink-0 2xl:hidden"
                        />
                    {:else}
                        <div
                            class="h-16 w-16 2xl:w-36 2xl:h-36 bg-card/50 flex 2xl:hidden items-center justify-center flex-shrink-0">
                            <MusicIcon class="h-8 w-8 2xl:h-36 2xl:w-36 text-text-muted" />
                        </div>
                    {/if}

                    <div class="flex flex-col gap-2 2xl:items-center 2xl:justify-start flex-grow min-w-0">
                        <p class="truncate w-full">{currentSong?.name ?? 'No song selected'}</p>
                        <p class="truncate text-text-muted w-full">{currentSong?.metadata?.artist ?? 'Unknown'}</p>
                    </div>
                </div>

                <!-- Playback Controls -->
                <div class="hidden 2xl:flex items-center justify-center gap-4 order-2 2xl:order-1">
                    <!-- Speed -->
                    <DropdownMenu.Root>
                        <DropdownMenu.Trigger>
                            <Button variant="ghost" size="icon-xl" class="rounded-full hidden 2xl:flex">
                                <CircleGaugeIcon />
                            </Button>
                        </DropdownMenu.Trigger>
                        <DropdownMenu.Content class="w-96" side="top">
                            <DropdownMenu.Label>
                                <div class="flex items-center justify-between">
                                    <span>Speed</span>
                                    <span>{playbackRate.toFixed(2)}x</span>
                                </div>
                            </DropdownMenu.Label>
                            <DropdownMenu.Separator />
                            <DropdownMenu.Group>
                                <DropdownMenu.Item>
                                    <div class="p-4 w-full">
                                        <Slider
                                            type="single"
                                            bind:value={playbackRate}
                                            min={0.7}
                                            max={1.3}
                                            step={0.05}
                                            onValueChange={syncPlaybackRate}
                                            onValueCommit={() => updatePreference('music_default_speed', playbackRate)}
                                        />
                                    </div>
                                </DropdownMenu.Item>
                            </DropdownMenu.Group>
                        </DropdownMenu.Content>
                    </DropdownMenu.Root>

                    <!-- Shuffle -->
                    <Button variant="ghost" size="icon-xl" class="rounded-full opacity-{shuffle ? '100' : '50'}"
                            onclick={toggleShuffle}>
                        <ShuffleIcon />
                    </Button>

                    <!-- Previous -->
                    <Button variant="ghost" size="icon-xl" class="rounded-full" onclick={playPrevious}>
                        <SkipBackIcon class="size-4 2xl:size-5" />
                    </Button>

                    <!-- Play/Pause -->
                    <Button variant="ghost" size="icon-lg" class="rounded-full h-16 w-16" onclick={togglePlay}>
                        {#if paused}
                            <PlayIcon class="size-8" />
                        {:else}
                            <PauseIcon class="size-8" />
                        {/if}
                    </Button>

                    <!-- Next -->
                    <Button variant="ghost" size="icon-xl" class="rounded-full" onclick={playNext}>
                        <SkipForwardIcon class="size-4 2xl:size-5" />
                    </Button>

                    <!-- Repeat -->
                    <Button variant="ghost" size="icon-xl" class="rounded-full" onclick={toggleRepeat}>
                        {#if repeatMode === 'one'}
                            <Repeat1Icon />
                        {:else}
                            <RepeatIcon />
                        {/if}
                    </Button>

                    <!-- Volume -->
                    <DropdownMenu.Root>
                        <DropdownMenu.Trigger>
                            <Button variant="ghost" size="icon-xl" class="rounded-full hidden 2xl:inline-flex">
                                {#if muted}
                                    <VolumeXIcon />
                                {:else}
                                    <Volume2Icon />
                                {/if}
                            </Button>
                        </DropdownMenu.Trigger>
                        <DropdownMenu.Content class="w-96" side="top">
                            <DropdownMenu.Label>
                                <div class="flex items-center justify-between">
                                    <span>Volume</span>
                                    <span>{(volume * 100).toFixed(0)}%</span>
                                </div>
                            </DropdownMenu.Label>
                            <DropdownMenu.Separator />
                            <DropdownMenu.Group>
                                <DropdownMenu.Item>
                                    <div class="p-4 w-full">
                                        <Slider
                                            type="single"
                                            bind:value={volume}
                                            min={0}
                                            max={1}
                                            step={0.1}
                                            onValueChange={syncVolume}
                                            onValueCommit={() => updatePreference('music_default_volume', Math.round(volume * 100))}
                                        />
                                    </div>
                                </DropdownMenu.Item>
                            </DropdownMenu.Group>
                        </DropdownMenu.Content>
                    </DropdownMenu.Root>
                </div>
            </div>

            <!-- Progress Bar -->
            <div class="flex gap-4 2xl:gap-4 items w-full items-center flex-grow px-2 2xl:px-0 order-1 2xl:order-2">
                <span class="w-8 text-left flex-shrink-0">{formatTime(currentTime)}</span>
                <div class="flex-grow min-w-0" onpointerdown={handleSeekStart}>
                    <Slider
                        type="single"
                        bind:value={currentTime}
                        max={duration}
                        step={1}
                        onValueChange={handleSeekChange}
                        onValueCommit={handleSeekCommit}
                    />
                </div>
                <span class="w-8 text-right flex-shrink-0">{formatTime(duration)}</span>
            </div>

            <!-- Speed/Pitch -->
            <div
                class="flex 2xl:hidden gap-4 2xl:gap-4 items w-full items-center flex-grow px-2 2xl:px-0 order-1 2xl:order-2">
                <span class="w-8 text-left flex-shrink-0">0.7x</span>
                <Slider
                    type="single"
                    bind:value={playbackRate}
                    min={0.7}
                    max={1.3}
                    step={0.05}
                    onValueChange={syncPlaybackRate}
                    onValueCommit={() => updatePreference('music_default_speed', playbackRate)}
                />
                <span class="w-8 text-right flex-shrink-0">1.3x</span>
            </div>

            <!-- Playback Controls -->
            <div class="flex 2xl:hidden items-center justify-center gap-4 order-2 2xl:order-1">
                <!-- Shuffle -->
                <Button variant="ghost" size="icon-xl" class="rounded-full opacity-{shuffle ? '100' : '50'}"
                        onclick={toggleShuffle}>
                    <ShuffleIcon />
                </Button>

                <!-- Previous -->
                <Button variant="ghost" size="icon-xl" class="rounded-full" onclick={playPrevious}>
                    <SkipBackIcon class="size-4 2xl:size-5" />
                </Button>

                <!-- Play/Pause -->
                <Button variant="ghost" size="icon-lg" class="rounded-full h-16 w-16" onclick={togglePlay}>
                    {#if paused}
                        <PlayIcon class="size-8" />
                    {:else}
                        <PauseIcon class="size-8" />
                    {/if}
                </Button>

                <!-- Next -->
                <Button variant="ghost" size="icon-xl" class="rounded-full" onclick={playNext}>
                    <SkipForwardIcon class="size-4 2xl:size-5" />
                </Button>

                <!-- Repeat -->
                <Button variant="ghost" size="icon-xl" class="rounded-full" onclick={toggleRepeat}>
                    {#if repeatMode === 'one'}
                        <Repeat1Icon />
                    {:else}
                        <RepeatIcon />
                    {/if}
                </Button>
            </div>
        </div>
    </div>
</div>
