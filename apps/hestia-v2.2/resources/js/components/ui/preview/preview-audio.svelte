<script lang="ts">
    void [Avatar, ButtonGroup, Volume2Icon, VolumeOffIcon, PauseIcon, PlayIcon];

    import PauseIcon from '@lucide/svelte/icons/pause';
    import PlayIcon from '@lucide/svelte/icons/play';
    import Volume2Icon from '@lucide/svelte/icons/volume-2';
    import VolumeOffIcon from '@lucide/svelte/icons/volume-off';
    import { onMount } from 'svelte';
    import * as Avatar from '@/components/ui/avatar';
    import { Button } from '@/components/ui/button';
    import * as ButtonGroup from '@/components/ui/button-group';
    import { Slider } from '@/components/ui/slider';

    let { src, title, albumArtUrl }: { src: string; title: string; albumArtUrl: string } = $props();
    let audio = $state<HTMLAudioElement | null>(null);

    let current = $state(0);
    let duration = $state(0);
    let isPaused = $state(true);
    let volume = $state(1);
    let isMuted = $state(false);
    let previousVolume = $state(1);

    function onLoaded(): void {
        if (!audio) {
            return;
        }

        duration = audio.duration;
        volume = audio.volume;
        isPaused = false;
        isMuted = audio.muted || volume === 0;
    }

    function stop(e: MouseEvent): void {
        e.stopPropagation();
    }

    $effect(() => {
        src;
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

                if (audio) {
                    audio.currentTime = Math.max(0, audio.currentTime - 10);
                }
            }

            if (e.key === 'ArrowRight') {
                e.preventDefault();

                if (audio) {
                    audio.currentTime = Math.min(duration, audio.currentTime + 10);
                }
            }
        }

        window.addEventListener('keydown', onKeyDown);
    });

    // endregion

    // region --- Playback ---------------------------------------------------------------------------------------------
    function togglePlay(): void {
        if (!audio) {
            return;
        }

        audio.paused ? audio.play() : audio.pause();
    }

    function scrub(): void {
        if (!audio) {
            return;
        }

        audio.currentTime = current;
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
        if (!audio) {
            return;
        }

        if (!isMuted) {
            previousVolume = volume || previousVolume;
            volume = 0;
            audio.volume = 0;
            audio.muted = true;
            isMuted = true;
        } else {
            volume = previousVolume;
            audio.volume = previousVolume;
            audio.muted = false;
            isMuted = false;
        }
    }

    function updateVolume(): void {
        if (!audio) {
            return;
        }

        audio.volume = volume;
        isMuted = volume === 0;
    }

    // endregion
</script>

<div class="flex justify-center w-full">
    <div
        class="flex flex-col items-center justify-center relative overflow-hidden w-[min(36rem,100vw)] bg-secondary rounded-md"
        onclick={(e) => {
 stop(e); togglePlay();
}}
        role="presentation"
    >
        <!-- Background image layer -->
        <div class="absolute inset-0 overflow-hidden">
            <img src={albumArtUrl} alt="album art" class="w-full h-full object-cover opacity-60">
        </div>

        <!-- Frosted glass layer -->
        <div class="absolute inset-0 backdrop-blur-lg bg-secondary/40"></div>

        <audio
            bind:this={audio}
            {src}
            autoplay
            onloadedmetadata={onLoaded}
            onplay={() => (isPaused = false)}
            onpause={() => (isPaused = true)}
            ontimeupdate={() => {
 if (audio) {
current = audio.currentTime;
}
}}
            onvolumechange={() => {
 if (audio) {
volume = audio.volume;
}
}}
        ></audio>

        <!-- Art + Info -->
        <div class="relative z-10 flex flex-col items-center gap-6 p-12">
            <Avatar.Root class="size-32">
                <Avatar.Image src={albumArtUrl} alt={title} />
                <Avatar.Fallback>{title[0]}</Avatar.Fallback>
            </Avatar.Root>

            <div class="flex flex-col gap-1 min-w-0">
                <p class="font-semibold truncate">{title}</p>
            </div>
        </div>

        <!-- Controls -->
        <div
            class="px-4 py-2 bg-secondary/90 flex items-center gap-4 z-10 w-full"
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
                        <Button variant="secondary" onclick={togglePlay} class="gap-2">
                            {#if isPaused}
                                <PlayIcon />
                            {:else}
                                <PauseIcon />
                            {/if}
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
                        <Button variant="secondary" size="icon" onclick={toggleMute}>
                            {#if isMuted}
                                <VolumeOffIcon />
                            {:else}
                                <Volume2Icon />
                            {/if}
                        </Button>
                    </ButtonGroup.Root>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Fixed filename position at bottom -->
<div class="fixed bottom-6 left-0 right-0 flex justify-center px-8">
    <p class="truncate max-w-full">{title}</p>
</div>
