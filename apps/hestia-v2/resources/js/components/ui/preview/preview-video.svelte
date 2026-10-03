<script lang="ts">
    void [ExpandIcon, LightbulbIcon, LightbulbOffIcon, PauseIcon, PlayIcon, Volume2Icon, VolumeOffIcon, ButtonGroup];

    import ExpandIcon from '@lucide/svelte/icons/expand';
    import LightbulbIcon from '@lucide/svelte/icons/lightbulb';
    import LightbulbOffIcon from '@lucide/svelte/icons/lightbulb-off';
    import PauseIcon from '@lucide/svelte/icons/pause';
    import PlayIcon from '@lucide/svelte/icons/play';
    import Volume2Icon from '@lucide/svelte/icons/volume-2';
    import VolumeOffIcon from '@lucide/svelte/icons/volume-off';
    import { onMount } from 'svelte';
    import { Button } from '@/components/ui/button';
    import * as ButtonGroup from '@/components/ui/button-group';
    import { Slider } from '@/components/ui/slider';

    let { src, title }: { src: string; title: string } = $props();

    let video = $state<HTMLVideoElement | null>(null);
    let videoContainer = $state<HTMLDivElement | null>(null);

    let loaded = $state(false);
    let current = $state(0);
    let duration = $state(0);
    let isPaused = $state(true);
    let volume = $state(1);
    let isMuted = $state(false);
    let previousVolume = $state(1);
    let isFullscreen = $state(false);
    let showControls = $state(false);
    let hideControlsTimeout: ReturnType<typeof setTimeout> | null = $state(null);
    let lightsOut = $state(false);
    let portalTarget = $state<HTMLElement | null>(null);
    let isVertical = $state(false);

    onMount(() => {
        videoContainer?.focus();
        portalTarget = document.body;
    });

    $effect(() => {
        src; // track src changes
        loaded = false;
        isPaused = false;
    });

    // region --- Event Listeners --------------------------------------------------------------------------------------
    onMount(() => {
        function onKeyDown(e: KeyboardEvent) {
            if (e.key === ' ' || e.key === 'Spacebar') {
                e.preventDefault();
                togglePlay();
            }

            if (e.key === 'ArrowLeft') {
                e.preventDefault();

                if (video) {
                    video.currentTime = Math.max(0, video.currentTime - 10);
                }
            }

            if (e.key === 'ArrowRight') {
                e.preventDefault();

                if (video) {
                    video.currentTime = Math.min(duration, video.currentTime + 10);
                }
            }

            if (e.key === 'f' || e.key === 'F') {
                e.preventDefault();
                toggleFullscreen();
            }

            if (e.key === 'Escape' && lightsOut) {
                e.preventDefault();
                lightsOut = false;
            }
        }

        window.addEventListener('keydown', onKeyDown);

        return () => {
            window.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('fullscreenchange', onFullscreenChange);

            if (hideControlsTimeout) {
                clearTimeout(hideControlsTimeout);
            }
        };
    });

    // endregion

    // region --- Playback ---------------------------------------------------------------------------------------------
    function togglePlay(): void {
        if (!video) {
            return;
        }

        video.paused ? video.play() : video.pause();
    }

    function scrub(): void {
        if (!video) {
            return;
        }

        video.currentTime = current;
    }

    const formatTime = (t: number): string => {
        if (!t) {
            return '0:00';
        }

        const m = Math.floor(t / 60);
        const s = Math.floor(t % 60).toString().padStart(2, '0');

        return `${m}:${s}`;
    };

    // endregion

    // region --- Volume -----------------------------------------------------------------------------------------------
    function toggleMute(): void {
        if (!video) {
            return;
        }

        if (!isMuted) {
            previousVolume = volume || previousVolume;
            volume = 0;
            video.volume = 0;
            video.muted = true;
            isMuted = true;
        } else {
            volume = previousVolume;
            video.volume = previousVolume;
            video.muted = false;
            isMuted = false;
        }
    }

    function updateVolume(): void {
        if (!video) {
            return;
        }

        video.volume = volume;
        isMuted = volume === 0;
    }

    // endregion

    // region --- Lights Out -------------------------------------------------------------------------------------------
    function toggleLights(): void {
        lightsOut = !lightsOut;
    }

    // endregion

    // region --- Full Screen ------------------------------------------------------------------------------------------
    function toggleFullscreen(): void {
        if (!videoContainer) {
            return;
        }

        document.fullscreenElement ? document.exitFullscreen() : videoContainer.requestFullscreen();
    }

    function onFullscreenChange(): void {
        isFullscreen = document.fullscreenElement === videoContainer;
    }

    // endregion

    function onLoaded(): void {
        if (!video) {
            return;
        }

        duration = video.duration;
        volume = video.volume;
        isPaused = false;
        isMuted = video.muted || volume === 0;
        isVertical = video.videoHeight > video.videoWidth;
        loaded = true;
    }

    function onTimeUpdate(): void {
        if (!video) {
            return;
        }

        current = video.currentTime;
    }

    function onMouseMove(): void {
        if (!isFullscreen) {
            return;
        }

        if (hideControlsTimeout) {
            clearTimeout(hideControlsTimeout);
        }

        showControls = true;
        hideControlsTimeout = setTimeout(() => {
            showControls = false;
        }, 1000);
    }

    function stop(e: MouseEvent): void {
        e.stopPropagation();
    }
</script>

{#if lightsOut && portalTarget}
    <div class="fixed inset-0 bg-black duration-300 transition-all" style="z-index: 999;" role="presentation"
         onclick={() => (lightsOut = false)}>
    </div>
{/if}

{#if src}
    <div
        bind:this={videoContainer}
        class="flex items-center justify-center relative w-fit overflow-hidden mx-20
           {isVertical ? 'h-[calc(100vh-8rem)] max-h-[calc(100vh-8rem)]' : 'max-h-[60vh]'}
           {isFullscreen && !showControls ? 'cursor-none' : 'cursor-auto'}"
        style={lightsOut ? 'position: relative; z-index: 999;' : ''}
        onmouseenter={() => (showControls = true)}
        onmouseleave={() => (showControls = false)}
        onmousemove={onMouseMove}
        onclick={(e) => {
         stop(e); togglePlay();
        }}
        ondblclick={toggleFullscreen}
        role="presentation"
    >
        <video
            bind:this={video}
            controls={false}
            autoplay
            loop
            {src}
            class="object-contain h-full rounded-md"
            onloadedmetadata={onLoaded}
            onplay={() => (isPaused = false)}
            onpause={() => (isPaused = true)}
            onvolumechange={() => (volume = video?.volume ?? 1)}
            ontimeupdate={onTimeUpdate}
        >
            <track kind="captions" src="" />
            <p class="opacity-80 p-4">Your browser does not support the video tag.</p>
        </video>

        <!-- Has Video Loaded -->
        {#if loaded}

            <!-- Paused Overlay -->
            {#if isPaused}
                <div
                    class="absolute inset-0 flex flex-col space-y-8 items-center justify-center bg-card/60 grayscale-100 transition-all duration-300 cursor-pointer px-12"
                    onclick={(e) => {
                     stop(e); togglePlay();
                    }}
                    role="presentation"
                >
                    <span class="text-2xl tracking-widest font-medium">PAUSED</span>
                    <span class="text-center">{title}</span>
                </div>
            {/if}

            <!-- Controls -->
            <div
                class="absolute bottom-0 left-0 right-0 px-4 py-2 bg-secondary/90 flex items-center gap-4 transition-opacity duration-300"
                style={showControls || isPaused ? 'opacity:1' : 'opacity:0; pointer-events:none;'}
                onclick={stop}
                role="presentation"
            >
                <div class="flex flex-col flex-items gap-4 w-full">

                    <!-- Seeker -->
                    <div class="w-full pt-4">
                        <Slider type="single" bind:value={current} min={0} max={duration} step={0.1}
                                onValueCommit={scrub} />
                    </div>

                    <!-- Controls -->
                    <div class="flex items-center justify-center gap-2 w-auto">

                        <ButtonGroup.Root>

                            <!-- Play/Pause -->
                            <Button variant="secondary" onclick={togglePlay} class="gap-2">
                                {#if isPaused}
                                    <PlayIcon />
                                {:else}
                                    <PauseIcon />
                                {/if}

                                <!-- Current / Duration -->
                                <span>{formatTime(current)} / {formatTime(duration)}</span>

                            </Button>
                        </ButtonGroup.Root>

                        <!-- Volume -->
                        <div class="w-24 shrink-0 h-10 flex items-center px-2">
                            <Slider type="single" bind:value={volume} min={0} max={1} step={0.01}
                                    onValueChange={updateVolume} />
                        </div>

                        <!-- Spacer -->
                        <div class="ml-auto"></div>

                        <ButtonGroup.Root>

                            <!-- Mute/Unmute -->
                            <Button variant="secondary" size="icon" onclick={toggleMute}>
                                {#if isMuted}
                                    <VolumeOffIcon />
                                {:else}
                                    <Volume2Icon />
                                {/if}
                            </Button>

                            <!-- Lights Out -->
                            <Button variant="secondary" size="icon" onclick={toggleLights}>
                                {#if lightsOut}
                                    <LightbulbIcon />
                                {:else}
                                    <LightbulbOffIcon />
                                {/if}
                            </Button>

                            <!-- Expand -->
                            <Button variant="secondary" size="icon" onclick={toggleFullscreen}>
                                <ExpandIcon />
                            </Button>
                        </ButtonGroup.Root>
                    </div>
                </div>
            </div>
        {/if}
    </div>
{/if}

<!-- Fixed filename position at bottom -->
<div class="fixed bottom-6 left-0 right-0 flex justify-center px-8">
    <p class="truncate max-w-full">{title}</p>
</div>
