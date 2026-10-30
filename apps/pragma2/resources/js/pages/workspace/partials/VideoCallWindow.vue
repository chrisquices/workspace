<script setup lang="ts">
import type { DraggableEngine, DraggableResizeSide } from 'workspace-packages/ui-interactions/draggable';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, triggerRef } from 'vue';
import { ChevronDown, ChevronUp, Ellipsis, Mic, Minimize2, MonitorUp, PhoneOff, Video } from '@lucide/vue';
import { Avatar, AvatarFallback, AvatarImage } from 'workspace-packages/ui/avatar';
import { Badge } from 'workspace-packages/ui/badge';
import { Button } from 'workspace-packages/ui/button';
import { createDraggable } from 'workspace-packages/ui-interactions/draggable';

const boxElement = ref<HTMLElement | null>(null);
const engine = shallowRef<DraggableEngine | null>(null);
const expanded = ref(false);
const expandedSurface = ref(false);
const expanding = ref(false);
const participantsVisible = ref(true);
const pointerStart = ref<{ x: number; y: number } | null>(null);
const overlayTransform = ref('none');
const tileBounds = ref<{
    left: number;
    top: number;
    width: number;
    height: number;
} | null>(null);
const collapsing = ref(false);

function createAvatarSource(initials: string, color: string): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" opacity="0.8"><rect width="40" height="40" rx="20" fill="${color}"/><text x="20" y="25" fill="white" font-family="sans-serif" font-size="14" font-weight="600" text-anchor="middle">${initials}</text></svg>`;

    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const participants = [
    {
        initials: 'AM',
        name: 'Avery M.',
        avatarClass: 'bg-accent/20 text-accent-foreground',
        avatarSource: createAvatarSource('AM', '#7c3aed'),
    },
    {
        initials: 'JD',
        name: 'Jordan D.',
        avatarClass: 'bg-primary/10 text-primary',
        avatarSource: createAvatarSource('JD', '#2563eb'),
    },
    {
        initials: 'RK',
        name: 'Riley K.',
        avatarClass: 'bg-success/15 text-success',
        avatarSource: createAvatarSource('RK', '#16a34a'),
    },
    {
        initials: 'SL',
        name: 'Sam L.',
        avatarClass: 'bg-warning/15 text-warning',
        avatarSource: createAvatarSource('SL', '#d97706'),
    },
    {
        initials: 'TC',
        name: 'Taylor C.',
        avatarClass: 'bg-info/15 text-info',
        avatarSource: createAvatarSource('TC', '#0891b2'),
    },
    {
        initials: 'AM',
        name: 'Avery M.',
        avatarClass: 'bg-accent/20 text-accent-foreground',
        avatarSource: createAvatarSource('AM', '#7c3aed'),
    },
    {
        initials: 'JD',
        name: 'Jordan D.',
        avatarClass: 'bg-primary/10 text-primary',
        avatarSource: createAvatarSource('JD', '#2563eb'),
    },
    {
        initials: 'RK',
        name: 'Riley K.',
        avatarClass: 'bg-success/15 text-success',
        avatarSource: createAvatarSource('RK', '#16a34a'),
    },
    {
        initials: 'SL',
        name: 'Sam L.',
        avatarClass: 'bg-warning/15 text-warning',
        avatarSource: createAvatarSource('SL', '#d97706'),
    },
    {
        initials: 'TC',
        name: 'Taylor C.',
        avatarClass: 'bg-info/15 text-info',
        avatarSource: createAvatarSource('TC', '#0891b2'),
    },
    {
        initials: 'AM',
        name: 'Avery M.',
        avatarClass: 'bg-accent/20 text-accent-foreground',
        avatarSource: createAvatarSource('AM', '#7c3aed'),
    },
    {
        initials: 'JD',
        name: 'Jordan D.',
        avatarClass: 'bg-primary/10 text-primary',
        avatarSource: createAvatarSource('JD', '#2563eb'),
    },
    {
        initials: 'RK',
        name: 'Riley K.',
        avatarClass: 'bg-success/15 text-success',
        avatarSource: createAvatarSource('RK', '#16a34a'),
    },
    {
        initials: 'SL',
        name: 'Sam L.',
        avatarClass: 'bg-warning/15 text-warning',
        avatarSource: createAvatarSource('SL', '#d97706'),
    },
    {
        initials: 'TC',
        name: 'Taylor C.',
        avatarClass: 'bg-info/15 text-info',
        avatarSource: createAvatarSource('TC', '#0891b2'),
    },
] as const;
const allResizeHandles: DraggableResizeSide[] = [
    'nw',
    'n',
    'ne',
    'e',
    'se',
    's',
    'sw',
    'w',
];
const state = computed(function () {
    return engine.value?.getState();
});
const emit = defineEmits<{
    workspacePanelsVisibility: [visible: boolean];
}>();

onMounted(function () {
    createWindowEngine();
    window.addEventListener('keydown', collapseOnEscape);
});

onBeforeUnmount(function () {
    window.removeEventListener('keydown', collapseOnEscape);
    engine.value?.destroy();
});

function createWindowEngine(): void {
    if (!boxElement.value) {
        return;
    }

    engine.value?.destroy();

    engine.value = createDraggable(boxElement.value, {
        handle: null,
        axis: 'both',
        bounds: 'parent',
        threshold: 5,
        disabled: false,
        resizable: true,
        minWidth: 320,
        minHeight: 180,
        maxWidth: 640,
        maxHeight: 360,
        aspectRatio: 16 / 9,
        resizeEdgeSize: 12,
        resizeHandles: allResizeHandles,
        onChange() {
            triggerRef(engine);
        },
    });

    engine.value.setSize(320, 180);
}

function recordPointerStart(event: PointerEvent): void {
    pointerStart.value = { x: event.clientX, y: event.clientY };
}

function expandWindow(event: MouseEvent): void {
    const start = pointerStart.value;

    pointerStart.value = null;

    if (
        start &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 5
    ) {
        return;
    }

    if (expanding.value || expanded.value) {
        return;
    }

    expanding.value = true;
    engine.value?.setDisabled(true);
    emit('workspacePanelsVisibility', false);

    tileBounds.value = readTileBounds();
    overlayTransform.value = getTileTransform();
    expanded.value = true;
    expanding.value = false;

    window.requestAnimationFrame(function () {
        overlayTransform.value = 'none';

        window.requestAnimationFrame(function () {
            expandedSurface.value = true;
        });
    });
}

function collapseWindow(event?: Event): void {
    event?.stopPropagation();

    if (collapsing.value) {
        return;
    }

    collapsing.value = true;
    expandedSurface.value = false;
    overlayTransform.value = getTileTransform();

    window.setTimeout(function () {
        expanded.value = false;
        engine.value?.setDisabled(false);
        overlayTransform.value = 'none';
        collapsing.value = false;
        emit('workspacePanelsVisibility', true);
    }, 300);
}

function collapseOnEscape(event: KeyboardEvent): void {
    if (event.key === 'Escape' && expanded.value) {
        collapseWindow();
    }
}

function preventWindowExpansion(event: MouseEvent): void {
    event.stopPropagation();
}

function toggleParticipants(): void {
    participantsVisible.value = !participantsVisible.value;
}

function readTileBounds(): {
    left: number;
    top: number;
    width: number;
    height: number;
} | null {
    const bounds = boxElement.value?.getBoundingClientRect();

    if (!bounds) {
        return null;
    }

    return {
        left: bounds.left,
        top: bounds.top,
        width: bounds.width,
        height: bounds.height,
    };
}

function getTileTransform(): string {
    const bounds = tileBounds.value;
    const containerBounds =
        boxElement.value?.parentElement?.getBoundingClientRect();

    if (!bounds || !containerBounds) {
        return 'none';
    }

    const x =
        bounds.left +
        bounds.width / 2 -
        (containerBounds.left + containerBounds.width / 2);
    const y =
        bounds.top +
        bounds.height / 2 -
        (containerBounds.top + containerBounds.height / 2);

    return `translate(${x}px, ${y}px) scale(${bounds.width / containerBounds.width}, ${bounds.height / containerBounds.height})`;
}
</script>

<template>
    <div
        ref="boxElement"
        v-show="!expanded"
        class="absolute top-6 left-6 z-10 flex touch-none flex-col will-change-transform select-none"
        @pointerdown="recordPointerStart"
        @click="expandWindow"
        :style="{
            transform: state?.transform,
            width: state?.width ? `${state.width}px` : undefined,
            height: state?.height ? `${state.height}px` : undefined,
            cursor: state?.cursor || (state?.dragging ? 'grabbing' : 'grab'),
        }">
        <section
            class="solid-surface noise-texture h-full w-full overflow-hidden rounded-xl border border-border bg-popover shadow-popover!">
            <div
                class="relative flex aspect-video h-full w-full items-center justify-center">
                <div
                    class="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Video class="size-6" />
                </div>

                <!-- Toggle microphone -->
                <Button type="button" variant="secondary" size="icon" class="absolute right-3 bottom-3 rounded-full" @click="preventWindowExpansion" @pointerdown.stop>
                    <Mic class="size-3.5" />
                </Button>
            </div>
        </section>
    </div>

    <div
        v-if="expanded"
        class="absolute inset-0 z-20 origin-center transition-transform duration-300 ease-out"
        :style="{ transform: overlayTransform }">
        <div
            :class="[
                'pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-500 ease-out',
                { 'opacity-100': expandedSurface },
            ]" />

        <div class="flex h-full min-h-0 flex-col gap-4 p-4">

            <!-- Main Tile -->
            <div
                class="[container-type:size] grid min-h-0 flex-1 place-items-center">
                <div
                    class="solid-surface noise-texture relative flex aspect-video w-[min(100cqw,calc(100cqh*16/9))] items-center justify-center overflow-hidden rounded-2xl bg-surface-muted">
                    <div
                        class="solid-surface noise-texture flex size-20 items-center justify-center rounded-full bg-surface text-primary">
                        <Video class="size-9" />
                    </div>

                    <!-- You are presenting -->
                    <Badge
                        variant="primary"
                        class="absolute bottom-4 left-4 shadow-popover">
                        You are presenting
                    </Badge>
                </div>
            </div>

            <div
                v-show="participantsVisible"
                class="flex shrink-0 items-center gap-4 overflow-x-auto pb-1">
                <div
                    v-for="participant in participants"
                    :key="participant.name"
                    class="solid-surface noise-texture relative top-0 flex aspect-video w-64 shrink-0 items-start gap-2 overflow-hidden rounded-xl bg-surface-muted p-4">

                    <!-- Participant avatar -->
                    <Avatar class="size-8">
                        <AvatarImage :src="participant.avatarSource" :alt="participant.name" />
                        <AvatarFallback :class="[
                                'border-transparent font-semibold',
                                participant.avatarClass,
                            ]">{{ participant.initials }}</AvatarFallback>
                    </Avatar>
                    <p class="flex items-center text-xs font-medium">
                        {{ participant.name }}
                    </p>
                </div>
            </div>

            <nav
                class="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2">
                <div class="justify-self-start">

                    <!-- Toggle participants -->
                    <Button type="button" variant="ghost" size="icon-lg" class="rounded-full" @click="toggleParticipants">
                        <ChevronDown v-if="participantsVisible" />
                        <ChevronUp v-else />
                        <span class="sr-only">
                            {{
                                participantsVisible
                                    ? 'Hide participants'
                                    : 'Show participants'
                            }}
                        </span>
                    </Button>
                </div>

                <div class="flex flex-wrap items-center justify-center gap-2">

                    <!-- Toggle microphone -->
                    <Button type="button" variant="secondary" size="icon-lg" class="rounded-full">
                        <Mic />
                        <span class="sr-only">Toggle microphone</span>
                    </Button>

                    <!-- Toggle camera -->
                    <Button type="button" variant="secondary" size="icon-lg" class="rounded-full">
                        <Video />
                        <span class="sr-only">Toggle camera</span>
                    </Button>

                    <!-- Share screen -->
                    <Button type="button" variant="secondary" size="icon-lg" class="rounded-full">
                        <MonitorUp />
                        <span class="sr-only">Share screen</span>
                    </Button>

                    <!-- More call options -->
                    <Button type="button" variant="secondary" size="icon-lg" class="rounded-full">
                        <Ellipsis />
                        <span class="sr-only">More call options</span>
                    </Button>

                    <!-- Leave call -->
                    <Button type="button" variant="destructive" size="icon-lg" class="rounded-full">
                        <PhoneOff />
                        <span class="sr-only">Leave call</span>
                    </Button>
                </div>

                <div class="justify-self-end">

                    <!-- Collapse call window -->
                    <Button type="button" variant="ghost" size="icon-lg" class="rounded-full" @click="collapseWindow">
                        <Minimize2 />
                        <span class="sr-only">Collapse call window</span>
                    </Button>
                </div>
            </nav>
        </div>
    </div>
</template>
