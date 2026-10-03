<script lang="ts">
    import { onMount } from 'svelte';

    import { Button } from '@/components/ui/button';
    import { Slider } from '@/components/ui/slider';

    import { isImage, isVideo } from '@/lib/utils/mime';

    import ApertureIcon from '@lucide/svelte/icons/aperture';
    import Expand from '@lucide/svelte/icons/expand';
    import FolderIcon from '@lucide/svelte/icons/folder';
    import Image from '@lucide/svelte/icons/image';
    import ImageIcon from '@lucide/svelte/icons/image';
    import Loader2 from '@lucide/svelte/icons/loader-2';
    import Pause from '@lucide/svelte/icons/pause';
    import Play from '@lucide/svelte/icons/play';
    import VideoIcon from '@lucide/svelte/icons/video';
    import Volume2 from '@lucide/svelte/icons/volume-2';
    import VolumeX from '@lucide/svelte/icons/volume-x';






    // Props defined using $props()
    const { src, file } = $props<{ src: string; file: any }>();

    let video: HTMLVideoElement | null = $state(null);
    let videoContainer: HTMLDivElement | null = $state(null);

    let current = $state(0);
    let duration = $state(0);
    let isPaused = $state(true);
    let volume = $state(1);
    let isMuted = $state(false);
    let previousVolume = $state(1);
    let isFullscreen = $state(false);

    let showControls = $state(true);
    let hideTimer: NodeJS.Timeout | null = null;

    // ------------------ VIDEO LOGIC ------------------
    function onLoaded() {
        if (!video) return;

        // Determine aspect ratio for dynamic sizing
        const { videoWidth, videoHeight } = video;

        duration = video.duration;
        isPaused = video.paused;
        volume = video.volume;
        isMuted = video.muted || volume === 0;
        scheduleHide();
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
        // Use $state variables in event handlers
        document.addEventListener('fullscreenchange', onFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
    });

    function onFullscreenChange() {
        isFullscreen = document.fullscreenElement === videoContainer;
    }

    function toggleFullscreen() {
        if (!videoContainer) return;
        document.fullscreenElement ? document.exitFullscreen() : videoContainer.requestFullscreen();
    }

    function scheduleHide() {
        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = setTimeout(() => (showControls = false), 1000);
    }

    function onMouseMove() {
        showControls = true;
        scheduleHide();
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

    // Legacy $: replaced with $effect()
    $effect(() => {
        if (video && src) {
            setTimeout(() => {
                video?.play().catch(() => {});
            }, 200);
        }
    });

    function stop(e: MouseEvent) {
        e.stopPropagation();
    }
</script>

<div
    class="flex items-center justify-center relative"
    style="height: calc(100vh - 8rem);"
    bind:this={videoContainer}
    onmousemove={onMouseMove}
    onclick={stop}
>
    <video
        bind:this={video}
        controls={false}
        autoplay
        loop
        {src}
        type={file.mimeType}
        class="max-w-[calc(100vw-4rem)] max-h-full object-contain rounded-xl"
        alt={`Preview of video file: ${file.name || 'Video'}`}
        onloadedmetadata={onLoaded}
        onplay={() => (isPaused = false)}
        onpause={() => (isPaused = true)}
        onvolumechange={() => (volume = video?.volume ?? 1)}
        ontimeupdate={onTimeUpdate}
    >
        <p class="p-4">Your browser does not support the video tag.</p>
    </video>

    <!-- Video controls overlay -->
    <div
        class="absolute bottom-0 left-0 right-0 backdrop-blur-lg px-4 py-2 flex items-center gap-4 transition-opacity duration-300 rounded-b-lg"
        style={showControls ? 'opacity:1' : 'opacity:0; pointer-events:none;'}
    >
        <div class="flex flex-col flex-items gap-4 w-full">
            <div class="w-full pt-4">
                <Slider type="single" bind:value={current} min={0} max={duration} step={0.1} onValueCommit={scrub} />
            </div>

            <div class="flex items-center gap-4">
                <div class="bg-card/20 rounded-xl">
                    <Button variant="ghost" size="icon" onclick={togglePlay}>
                        {#if isPaused}
                            <Play size={22} />
                        {:else}
                            <Pause size={22} />
                        {/if}
                    </Button>
                </div>

                <div class="bg-card/20 rounded-xl h-10 flex items-center px-4">
                    <span>{formatTime(current)} / {formatTime(duration)}</span>
                </div>

                <div class="bg-card/20 rounded-xl w-36 flex-shrink-0 h-10 flex items-center px-4">
                    <Slider type="single" bind:value={volume} min={0} max={1} step={0.01} onValueChange={updateVolume} />
                </div>

                <div class="flex items-center bg-card/20 rounded-xl ml-auto">
                    <!--                        <Button variant="ghost" size="icon" onclick={captureThumbnail}>-->
                    <!--                            <ApertureIcon size={16}/>-->
                    <!--                        </Button>-->

                    <Button variant="ghost" size="icon" onclick={toggleFullscreen}>
                        <Expand size={16} />
                    </Button>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Fixed filename position at bottom -->
{#if !isFullscreen}
    <div class="fixed bottom-6 left-0 right-0 flex justify-center px-8">
        <p class="truncate max-w-full">{file.name}</p>
    </div>
{/if}
