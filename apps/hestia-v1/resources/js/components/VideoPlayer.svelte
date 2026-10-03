<script lang="ts">
    import { onMount } from 'svelte';

    import { Button } from '@/components/ui/button';
    import { Slider } from '@/components/ui/slider';

    import { isImage, isVideo } from '@/lib/utils/mime';

    import Expand from '@lucide/svelte/icons/expand';
    import FolderIcon from '@lucide/svelte/icons/folder';
    import Image from '@lucide/svelte/icons/image';
    import ImageIcon from '@lucide/svelte/icons/image';
    import LightbulbIcon from '@lucide/svelte/icons/lightbulb';
    import LightbulbOffIcon from '@lucide/svelte/icons/lightbulb-off';
    import Loader2 from '@lucide/svelte/icons/loader-2';
    import Pause from '@lucide/svelte/icons/pause';
    import Play from '@lucide/svelte/icons/play';
    import VideoIcon from '@lucide/svelte/icons/video';
    import Volume2 from '@lucide/svelte/icons/volume-2';
    import VolumeX from '@lucide/svelte/icons/volume-x';


    // Props defined using $props()
    const { src, file, overlay, subTrack } = $props<{ src: string; file: any; overlay?: any; subTrack?: any }>();

    let video: HTMLVideoElement | null = $state(null);
    let videoContainer: HTMLDivElement | null = $state(null);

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
    let portalTarget: HTMLElement | null = $state(null);

    // ------------------ VIDEO LOGIC ------------------
    function onLoaded() {
        if (!video) return;

        // Determine aspect ratio for dynamic sizing
        const { videoWidth, videoHeight } = video;

        duration = video.duration;
        isPaused = video.paused;
        volume = video.volume;
        isMuted = video.muted || volume === 0;
    }

    function onTimeUpdate() {
        if (!video) return;
        current = video.currentTime;
    }

    function togglePlay() {
        if (!video) return;
        video.paused ? video.play() : video.pause();
    }

    function scrub() {
        if (!video) return;
        video.currentTime = current;
    }

    function toggleMute() {
        if (!video) return;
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

    function updateVolume() {
        if (!video) return;
        video.volume = volume;
        isMuted = volume === 0;
    }

    onMount(() => {
        // Focus the video container on mount
        videoContainer?.focus();
        portalTarget = document.body; // Add this line

        document.addEventListener('fullscreenchange', onFullscreenChange);

        return () => {
            document.removeEventListener('fullscreenchange', onFullscreenChange);

            if (hideControlsTimeout) {
                clearTimeout(hideControlsTimeout);
            }
        };
    });

    function onFullscreenChange() {
        isFullscreen = document.fullscreenElement === videoContainer;
    }

    function toggleFullscreen() {
        if (!videoContainer) return;
        document.fullscreenElement ? document.exitFullscreen() : videoContainer.requestFullscreen();
    }

    function toggleLights() {
        lightsOut = !lightsOut;
    }

    function onMouseMove() {
        if (!isFullscreen) return;

        if (hideControlsTimeout) {
            clearTimeout(hideControlsTimeout);
        }

        showControls = true;

        hideControlsTimeout = setTimeout(() => {
            showControls = false;
        }, 1000);
    }

    function onMouseEnter() {
        showControls = true;
    }

    function onMouseLeave() {
        showControls = false;
    }

    async function captureThumbnail() {
        if (!video || !file) return;

        const t = video.currentTime;

        const res = await fetch('/api/videos/capture-frame', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ uid: file.uid, time: t }),
        });

        const data = await res.json();
        if (!data.success) return;
    }

    const formatTime = (t: number) => {
        if (!t) return '0:00';
        const m = Math.floor(t / 60);
        const s = Math.floor(t % 60)
            .toString()
            .padStart(2, '0');
        return `${m}:${s}`;
    };

    $effect(() => {
        if (video && src) {
            setTimeout(() => {
                video?.play().catch(() => {});
            }, 300);
        }
    });

    function stop(e: MouseEvent) {
        e.stopPropagation();
    }
</script>

<!-- Lights out overlay portal -->
{#if lightsOut && portalTarget}
    <div class="fixed inset-0 bg-black duration-300 transition-all" style="z-index: 998;" onclick={() => (lightsOut = false)} />
{/if}

<div
    class="flex items-center justify-center relative w-full aspect-[16/9] bg-card"
    class:cursor-none={isFullscreen && !showControls}
    style={lightsOut ? 'position: relative; z-index: 999;' : ''}
    bind:this={videoContainer}
    onmouseenter={onMouseEnter}
    onmouseleave={onMouseLeave}
    onmousemove={onMouseMove}
    onclick={(e) => {
        stop(e);
        togglePlay();
    }}
    ondblclick={toggleFullscreen}
    onkeydown={(e) => {
        if (e.key === ' ' || e.key === 'Spacebar') {
            e.preventDefault();
            togglePlay();
        }
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            if (video) video.currentTime = Math.max(0, video.currentTime - 10);
        }
        if (e.key === 'ArrowRight') {
            e.preventDefault();
            if (video) video.currentTime = Math.min(duration, video.currentTime + 10);
        }
        if (e.key === 'f' || e.key === 'F') {
            e.preventDefault();
            toggleFullscreen();
        }
        if (e.key === 'Escape' && lightsOut) {
            e.preventDefault();
            lightsOut = false;
        }
    }}
    tabindex="0"
>
    <video
        bind:this={video}
        controls={false}
        autoplay
        loop
        {src}
        type={file.mimeType}
        class="object-contain w-full aspect-[16/9] bg-card"
        alt={`Preview of video file: ${file.name || 'Video'}`}
        onloadedmetadata={onLoaded}
        onplay={() => (isPaused = false)}
        onpause={() => (isPaused = true)}
        onvolumechange={() => (volume = video?.volume ?? 1)}
        ontimeupdate={onTimeUpdate}
    >
        <p class="opacity-80 p-4">Your browser does not support the video tag.</p>
        {#if subTrack}
            <track kind="subtitles" src={subTrack.url} srclang={subTrack.lang} label={subTrack.title} default />
        {/if}
    </video>

    <!-- Play button overlay when paused -->
    {#if isPaused}
        <div
            class="absolute inset-0 flex flex-col space-y-8 items-center justify-center bg-card transition-opacity duration-300 cursor-pointer"
            onclick={(e) => {
                stop(e);
                togglePlay();
            }}
        >
            <div class="bg-card rounded-full p-6 hover:bg-card transition-colors">
                <Play size={48} />
            </div>

            <div class="bg-card rounded-full px-8 py-4 hover:bg-card transition-colors">
                <p>{file.name || 'Video'}</p>
            </div>
        </div>
    {/if}

    <!-- Video controls overlay -->
    <div
        class="absolute bottom-0 left-0 right-0 px-4 py-2 bg-card flex items-center gap-4 transition-opacity duration-300"
        style={showControls || isPaused ? 'opacity:1' : 'opacity:0; pointer-events:none;'}
        onclick={(e) => {
            stop(e);
        }}
    >
        <div class="flex flex-col flex-items gap-4 w-full">
            <div class="w-full pt-4">
                <Slider type="single" bind:value={current} min={0} max={duration} step={0.1} onValueCommit={scrub} />
            </div>

            <div class="flex items-center gap-4">
                <div class="bg-card/0 rounded-xl">
                    <Button variant="ghost" size="icon" onclick={togglePlay} class="rounded-xl">
                        {#if isPaused}
                            <Play size={22} />
                        {:else}
                            <Pause size={22} />
                        {/if}
                    </Button>
                </div>

                <div class="bg-card/0 rounded-xl h-10 flex items-center px-4">
                    <span>{formatTime(current)} / {formatTime(duration)}</span>
                </div>

                <div class="bg-card/0 rounded-xl w-36 flex-shrink-0 h-10 flex items-center px-4">
                    <Slider type="single" bind:value={volume} min={0} max={1} step={0.01} onValueChange={updateVolume} />
                </div>

                <div class="flex items-center bg-card/0 rounded-xl ml-auto">
                    <Button variant="ghost" size="icon" onclick={toggleLights} class="rounded-xl">
                        {#if lightsOut}
                            <LightbulbIcon size={16} />
                        {:else}
                            <LightbulbOffIcon size={16} />
                        {/if}
                    </Button>

                    <Button variant="ghost" size="icon" onclick={toggleFullscreen} class="rounded-xl">
                        <Expand size={16} />
                    </Button>
                </div>
            </div>
        </div>
    </div>
</div>
