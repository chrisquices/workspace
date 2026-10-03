<script lang="ts">
    import { Button } from '@/components/ui/button';

    import PauseIcon from '@lucide/svelte/icons/pause';
    import PlayIcon from '@lucide/svelte/icons/play';
    import Volume2Icon from '@lucide/svelte/icons/volume-2';
    import VolumeOffIcon from '@lucide/svelte/icons/volume-off';

    // FIX: Use $props() rune for component inputs
    const { src, file } = $props<{ src: string; file: { uid: string; name: string; mimeType: string | null } }>();

    // Use $state() for all mutable state variables
    let audio: HTMLAudioElement | null = $state(null);

    let current = $state(0);
    let duration = $state(0);
    let isPaused = $state(true);
    let volume = $state(1);
    let isMuted = $state(false);
    let previousVolume = $state(1);

    // ------------------ AUDIO LOGIC ------------------

    function onLoaded() {
        if (!audio) return;
        duration = audio.duration;
        isPaused = audio.paused;
        volume = audio.volume;
        isMuted = audio.muted || volume === 0;
    }

    function onTimeUpdate() {
        if (!audio) return;
        current = audio.currentTime;
    }

    function togglePlay() {
        if (!audio) return;
        audio.paused ? audio.play() : audio.pause();
    }

    function scrub() {
        if (!audio) return;
        audio.currentTime = current;
    }

    function toggleMute() {
        if (!audio) return;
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

    function updateVolume() {
        if (!audio) return;
        audio.volume = volume;
        isMuted = volume === 0;
    }

    const formatTime = (t: number) => {
        if (!t) return '0:00';
        const m = Math.floor(t / 60);
        const s = Math.floor(t % 60)
            .toString()
            .padStart(2, '0');
        return `${m}:${s}`;
    };

    // FIX: Use $effect() instead of onMount for side effects dependent on $state
    $effect(() => {
        if (audio) {
            // Attempt to auto-play after a short delay
            setTimeout(() => {
                audio?.play().catch(() => {
                    // Log to console if autoplay failed (e.g., due to browser restrictions)
                    console.log('Autoplay failed for audio file.');
                });
            }, 200);
        }
    });

    // Function to stop click propagation and prevent modal closure
    function stop(e: MouseEvent) {
        e.stopPropagation();
    }
</script>

<div class="w-full flex items-center justify-center relative max-w-3xl h-110">
    <div class="shadow-xl h-full w-full relative overflow-hidden" onclick={stop}>
        <div class="absolute w-full h-full z-0 bg-cover bg-center" style="background-image: url({file.thumbUrl});">
            <div class="absolute inset-0 bg-black/50"></div>
        </div>

        <div class="flex flex-col items-center gap-8 pt-16 pb-16 px-8 backdrop-blur-xl h-full w-full !z-10">
            <div class="w-56 h-56 flex items-center justify-center shadow-xl border-4 border-transparent backdrop-blur-xl">
                <img src="{file.thumbUrl}" alt="Audio thumbnail" class="w-full h-full object-cover" />
            </div>

            <div class="text-center w-full">
                <p class="text-xl font-bold truncate w-full shadow-text">
                    {file.name || 'Untitled Audio File'}
                </p>
            </div>
        </div>

        <div
            class="absolute z-10 bottom-0 w-full bg-card backdrop-blur-xl flex items-center gap-6 transition-opacity duration-300 text-card-text"
        >
            <Button variant="ghost" onclick={togglePlay}>
                {#if isPaused}
                    <PlayIcon name="play" size={24} />
                {/if}
                {#if !isPaused}
                    <PauseIcon name="pause" size={24} />
                {/if}
            </Button>

            <div class="flex items-center gap-2 flex-1">
                <div>{formatTime(current)}</div>

                <input
                    type="range"
                    min="0"
                    max={duration}
                    step="0.1"
                    bind:value={current}
                    oninput={scrub}
                    class="flex-1 accent-white bg-white/20"
                />

                <div>{formatTime(duration)}</div>
            </div>

            <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                bind:value={volume}
                oninput={updateVolume}
                class="w-24 accent-white bg-white/20"
            />

            <div class="flex items-center gap-4">
                <Button variant="ghost" onclick={toggleMute}>
                    {#if isMuted}
                        <VolumeOffIcon name="volume-off" size={24} />
                    {/if}
                    {#if !isMuted}
                        <Volume2Icon name="volume-high" size={24} />
                    {/if}
                </Button>
            </div>
        </div>

        <audio
            bind:this={audio}
            {src}
            type={file.mimeType}
            class="hidden"
            onloadedmetadata={onLoaded}
            ontimeupdate={onTimeUpdate}
            onplay={() => (isPaused = false)}
            onpause={() => (isPaused = true)}
            onvolumechange={() => (volume = audio?.volume ?? 1)}
        ></audio>
    </div>
</div>
