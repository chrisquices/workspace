<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, shallowRef} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {Caption} from 'workspace-packages/ui/caption';
import {Card, CardContent, CardHeader, CardTitle} from 'workspace-packages/ui/card';
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from 'workspace-packages/ui/collapsible';
import {createDraggable} from 'workspace-packages/ui-engines/draggable';
import type {DraggableEngine, DraggableState} from 'workspace-packages/ui-engines/draggable';
import type {LumiEngine, LumiError, LumiExpression, LumiState} from 'workspace-packages/ui-engines/lumi';

const props = defineProps<{engine: LumiEngine; reportError: (error: LumiError) => void}>();
const panel = ref<HTMLElement | null>(null);
const transform = ref('translate(0px, 0px)');
const state = shallowRef(props.engine.getState());
const sectionStorageKey = 'lumi.playground.sections';
const expanded = ref({expressions: true, movement: true, attention: true});
const ready = computed(function () {return state.value.status === 'ready';});
const canMove = computed(function () {return ready.value && !state.value.reducedMotion && (!state.value.bouncing || state.value.moving);});
const canBounce = computed(function () {return canMove.value && !state.value.moving && !state.value.bouncing;});
const expressions: {label: string; value: LumiExpression}[] = [
    {label: 'Neutral', value: 'neutral'},
    {label: 'Curious', value: 'curious'},
    {label: 'Happy', value: 'happy'},
];
const destinations = [
    {label: 'Up left', x: -1, y: -1},
    {label: 'Up', x: 0, y: -1},
    {label: 'Up right', x: 1, y: -1},
    {label: 'Left', x: -1, y: 0},
    {label: 'Center', x: 0, y: 0},
    {label: 'Right', x: 1, y: 0},
    {label: 'Down left', x: -1, y: 1},
    {label: 'Down', x: 0, y: 1},
    {label: 'Down right', x: 1, y: 1},
];
const attentionTargets = [
    {label: 'Look left', x: -1, y: 0},
    {label: 'Look up', x: 0, y: -1},
    {label: 'Look right', x: 1, y: 0},
    {label: 'Look down', x: 0, y: 1},
];
let draggable: DraggableEngine | null = null;
let unsubscribe: (() => void) | null = null;
let resizeObserver: ResizeObserver | null = null;

function restoreSections(): void {
    try {
        const saved: unknown = JSON.parse(window.localStorage.getItem(sectionStorageKey) ?? 'null');

        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) {
            return;
        }

        if ('expressions' in saved && typeof saved.expressions === 'boolean') {
            expanded.value.expressions = saved.expressions;
        }

        if ('movement' in saved && typeof saved.movement === 'boolean') {
            expanded.value.movement = saved.movement;
        }

        if ('attention' in saved && typeof saved.attention === 'boolean') {
            expanded.value.attention = saved.attention;
        }
    } catch {

        // Keep the defaults when storage is unavailable or its data is invalid.
    }
}

function setSectionOpen(section: keyof typeof expanded.value, open: boolean): void {
    expanded.value[section] = open;
    try {
        window.localStorage.setItem(sectionStorageKey, JSON.stringify(expanded.value));
    } catch {

        // The controls remain usable when browser storage is unavailable.
    }
}

function syncState(value: LumiState): void {
    state.value = value;
}

function syncDrag(value: DraggableState): void {
    transform.value = value.transform;
}

function keepPanelInBounds(): void {
    if (draggable) draggable.config.bounds = 'parent';
}

function movePanel(event: KeyboardEvent): void {
    if (!draggable || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        return;
    }

    event.preventDefault();
    const position = draggable.getState();
    draggable.config.position = {
        x: position.x + (event.key === 'ArrowLeft' ? -16 : event.key === 'ArrowRight' ? 16 : 0),
        y: position.y + (event.key === 'ArrowUp' ? -16 : event.key === 'ArrowDown' ? 16 : 0),
    };
}

function selectExpression(value: LumiExpression): void {
    props.engine.setExpression(value);
}

function moveLumi(x: number, y: number): void {
    const current = props.engine.getState();

    if (x === 0 && y === 0) {
        props.engine.moveTo(current.width / 2, current.height / 2);
        return;
    }

    props.engine.moveTo(current.x + x * 120, current.y + y * 120);
}

function bounceLumi(): void {
    props.engine.bounce();
}

function lookAt(x: number, y: number): void {
    const current = props.engine.getState();
    props.engine.lookAt(current.x + x * 140, current.y + y * 140);
}

function clearAttention(): void {
    props.engine.clearAttention();
}

onMounted(function () {
    restoreSections();
    unsubscribe = props.engine.subscribe(syncState);
    syncState(props.engine.getState());
    if (!panel.value) return;
    draggable = createDraggable({
        element: panel.value,
        config: {
            handle: '[data-drag-handle]',
            bounds: 'parent',
            onChange: syncDrag,
            onError: props.reportError,
        },
    });
    window.addEventListener('resize', keepPanelInBounds);
    resizeObserver = new ResizeObserver(keepPanelInBounds);
    resizeObserver.observe(panel.value);
});

onBeforeUnmount(function () {
    unsubscribe?.();
    resizeObserver?.disconnect();
    window.removeEventListener('resize', keepPanelInBounds);
    draggable?.destroy();
});
</script>

<template>
    <div ref="panel" class="pointer-events-auto absolute top-4 left-4 w-80 max-w-[calc(100vw-2rem)]" :style="{transform: transform}">

        <!-- Lumi playground -->
        <Card class="max-h-[calc(100dvh-2rem)] gap-2 py-3">
            <CardHeader data-drag-handle tabindex="0" role="group" aria-label="Move playground. Drag or use arrow keys." class="shrink-0 cursor-grab touch-none px-3 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing" @keydown="movePanel">
                <CardTitle class="text-sm">Lumi playground</CardTitle>
            </CardHeader>

            <CardContent class="min-h-0 gap-4 overflow-y-auto px-3">

                <!-- Expressions -->
                <Collapsible :open="expanded.expressions" @update:open="setSectionOpen('expressions', $event)">
                    <CollapsibleTrigger class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">

                        <!-- Expressions -->
                        <Caption>Expressions</Caption>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <div class="grid grid-cols-3 gap-1 pt-2">

                            <!-- Expression -->
                            <Button v-for="expression in expressions" :key="expression.value" type="button" size="sm" :variant="state.expression === expression.value ? 'primary' : 'secondary'" :aria-pressed="state.expression === expression.value" :disabled="!ready" class="min-w-0 whitespace-normal px-1" @click="selectExpression(expression.value)">
                                {{ expression.label }}
                            </Button>
                        </div>
                    </CollapsibleContent>
                </Collapsible>

                <!-- Movement -->
                <Collapsible :open="expanded.movement" @update:open="setSectionOpen('movement', $event)">
                    <CollapsibleTrigger class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">

                        <!-- Movement -->
                        <Caption>Movement</Caption>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <div class="grid grid-cols-3 gap-1 pt-2">

                            <!-- Destination -->
                            <Button v-for="destination in destinations" :key="destination.label" type="button" size="sm" variant="secondary" :disabled="!canMove" class="min-w-0 whitespace-normal px-1" @click="moveLumi(destination.x, destination.y)">
                                {{ destination.label }}
                            </Button>

                            <!-- Bounce -->
                            <Button type="button" size="sm" variant="secondary" :disabled="!canBounce" class="min-w-0 whitespace-normal px-1" @click="bounceLumi">
                                Bounce
                            </Button>
                        </div>
                    </CollapsibleContent>
                </Collapsible>

                <!-- Attention -->
                <Collapsible :open="expanded.attention" @update:open="setSectionOpen('attention', $event)">
                    <CollapsibleTrigger class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">

                        <!-- Attention -->
                        <Caption>Attention</Caption>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <div class="grid grid-cols-3 gap-1 pt-2">

                            <!-- Target -->
                            <Button v-for="target in attentionTargets" :key="target.label" type="button" size="sm" variant="secondary" :disabled="!ready" class="min-w-0 whitespace-normal px-1" @click="lookAt(target.x, target.y)">
                                {{ target.label }}
                            </Button>

                            <!-- Clear look -->
                            <Button type="button" size="sm" variant="secondary" :disabled="!ready" class="min-w-0 whitespace-normal px-1" @click="clearAttention">
                                Clear look
                            </Button>
                        </div>
                    </CollapsibleContent>
                </Collapsible>
            </CardContent>
        </Card>
    </div>
</template>
