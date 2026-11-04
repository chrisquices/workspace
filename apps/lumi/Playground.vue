<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, shallowRef} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {Caption} from 'workspace-packages/ui/caption';
import {Card, CardContent, CardHeader, CardTitle} from 'workspace-packages/ui/card';
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from 'workspace-packages/ui/collapsible';
import {Textarea} from 'workspace-packages/ui/textarea';
import {createDraggable} from 'workspace-packages/ui-engines/draggable';
import type {DraggableEngine, DraggableState} from 'workspace-packages/ui-engines/draggable';
import type {LumiEngine, LumiError, LumiExpression, LumiState} from 'workspace-packages/ui-engines/lumi';

const props = defineProps<{engine: LumiEngine; characters: {id: string; label: string; instruction: unknown}[]; reportError: (error: LumiError) => void}>();
const panel = ref<HTMLElement | null>(null);
const transform = ref('translate(0px, 0px)');
const state = shallowRef(props.engine.getState());
const sectionStorageKey = 'lumi.playground.sections';
const expanded = ref({characters: true, expressions: true, movement: true, attention: true, shape: true, animation: true});
const shapeInstruction = ref('');
const shapeError = ref('');
const ready = computed(function () {return state.value.status === 'ready';});
const canMove = computed(function () {return ready.value && state.value.fitsViewport && state.value.movementFitsViewport && !state.value.morphing && !state.value.reducedMotion && (!state.value.bouncing || state.value.moving);});
const canBounce = computed(function () {return canMove.value && !state.value.moving && !state.value.bouncing;});
const canExpress = computed(function () {return ready.value && !state.value.morphing && state.value.fitsViewport;});
const canApplyShape = computed(function () {return ready.value && !state.value.morphing && !state.value.moving && !state.value.bouncing;});
const canResetShape = computed(function () {return ready.value && (state.value.morphing || state.value.shape === 'custom');});
const canReplay = computed(function () {return ready.value && !state.value.morphing && !state.value.reducedMotion && state.value.fitsViewport && state.value.playback !== 'none';});
const shapeStatus = computed(function () {
    if (ready.value && !state.value.fitsViewport) {
        return 'This size no longer fits. Enlarge the viewport, apply a smaller size, or reset.';
    }

    if (state.value.morphing) return 'Transforming…';

    if (state.value.shape === 'custom') {
        const details = `${state.value.character?.label ?? 'Custom shape'} · ${state.value.expression ?? 'base pose'} · ${state.value.size} size · ${state.value.particleCount.toLocaleString()} particles`;
        return state.value.movementFitsViewport ? details : `${details}. More room is needed to hop.`;
    }

    if (state.value.moving || state.value.bouncing) {
        return 'Wait for movement to finish before applying.';
    }

    return 'Paste the JSON response from your shape-authoring chat.';
});
const destinations = computed(function () {return state.value.abilities.move ? [
    {label: 'Up left', x: -1, y: -1},
    {label: 'Up', x: 0, y: -1},
    {label: 'Up right', x: 1, y: -1},
    {label: 'Left', x: -1, y: 0},
    {label: 'Center', x: 0, y: 0},
    {label: 'Right', x: 1, y: 0},
    {label: 'Down left', x: -1, y: 1},
    {label: 'Down', x: 0, y: 1},
    {label: 'Down right', x: 1, y: 1},
] : [];});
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

        if ('characters' in saved && typeof saved.characters === 'boolean') {
            expanded.value.characters = saved.characters;
        }

        if ('movement' in saved && typeof saved.movement === 'boolean') {
            expanded.value.movement = saved.movement;
        }

        if ('attention' in saved && typeof saved.attention === 'boolean') {
            expanded.value.attention = saved.attention;
        }

        if ('shape' in saved && typeof saved.shape === 'boolean') {
            expanded.value.shape = saved.shape;
        }

        if ('animation' in saved && typeof saved.animation === 'boolean') {
            expanded.value.animation = saved.animation;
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
    props.engine.setExpression(state.value.expression === value ? null : value);
}

function selectCharacter(id: string): void {
    const character = props.characters.find(function (entry) {return entry.id === id;});
    if (!character) return;
    shapeError.value = '';
    try {
        if (!props.engine.applyShape(character.instruction)) {
            shapeError.value = 'Wait for the current movement or transformation to finish.';
        }
    } catch (error) {
        shapeError.value = error instanceof Error ? error.message : 'The character could not load.';
    }
}

function blinkCharacter(): void {
    props.engine.blink();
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

function applyShape(): void {
    shapeError.value = '';

    try {
        if (!props.engine.applyShape(shapeInstruction.value)) {
            shapeError.value = 'Wait until Lumi is ready and stationary, then apply again.';
        }
    } catch (error) {
        shapeError.value = error instanceof Error ? error.message : 'The shape could not be applied.';
    }
}

function resetShape(): void {
    shapeError.value = '';
    props.engine.resetShape();

    if (!props.engine.getState().character) {
        selectCharacter('lumi');
    }
}

function clearShapeError(): void {
    shapeError.value = '';
}

function replayAnimation(): void {
    props.engine.replayAnimation();
}

function pauseAnimation(): void {
    props.engine.pauseAnimation();
}

function resumeAnimation(): void {
    props.engine.resumeAnimation();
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

                <!-- Characters -->
                <Collapsible :open="expanded.characters" @update:open="setSectionOpen('characters', $event)">
                    <CollapsibleTrigger class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">

                        <!-- Characters -->
                        <Caption>Characters</Caption>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <div class="grid grid-cols-3 gap-1 pt-2">

                            <!-- Character -->
                            <Button v-for="character in props.characters" :key="character.id" type="button" size="sm" :variant="state.character?.id === character.id ? 'primary' : 'secondary'" :aria-pressed="state.character?.id === character.id" :disabled="!canApplyShape" class="min-w-0 whitespace-normal px-1" @click="selectCharacter(character.id)">
                                {{ character.label }}
                            </Button>
                        </div>
                    </CollapsibleContent>
                </Collapsible>
                <p v-if="shapeError" id="lumi-shape-error" role="alert" class="text-xs text-destructive">{{ shapeError }}</p>

                <!-- Expressions -->
                <Collapsible v-if="state.expressions.length" :open="expanded.expressions" @update:open="setSectionOpen('expressions', $event)">
                    <CollapsibleTrigger class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">

                        <!-- Expressions -->
                        <Caption>Expressions</Caption>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <div class="grid grid-cols-3 gap-1 pt-2">

                            <!-- Expression -->
                            <Button v-for="expression in state.expressions" :key="expression.id" type="button" size="sm" :variant="state.expression === expression.id ? 'primary' : 'secondary'" :aria-pressed="state.expression === expression.id" :disabled="!canExpress" class="min-w-0 whitespace-normal px-1" @click="selectExpression(expression.id)">
                                {{ expression.label }}
                            </Button>
                        </div>
                        <p class="pt-2 text-xs text-foreground-muted">Click the active expression again to restore the base pose.</p>
                    </CollapsibleContent>
                </Collapsible>

                <!-- Movement -->
                <Collapsible v-if="state.abilities.move || state.abilities.bounce" :open="expanded.movement" @update:open="setSectionOpen('movement', $event)">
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
                            <Button v-if="state.abilities.bounce" type="button" size="sm" variant="secondary" :disabled="!canBounce" class="min-w-0 whitespace-normal px-1" @click="bounceLumi">
                                Bounce
                            </Button>
                        </div>
                    </CollapsibleContent>
                </Collapsible>

                <!-- Attention -->
                <Collapsible v-if="state.abilities.attention" :open="expanded.attention" @update:open="setSectionOpen('attention', $event)">
                    <CollapsibleTrigger class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">

                        <!-- Attention -->
                        <Caption>Attention</Caption>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <div class="grid grid-cols-3 gap-1 pt-2">

                            <!-- Target -->
                            <Button v-for="target in attentionTargets" :key="target.label" type="button" size="sm" variant="secondary" :disabled="!canExpress" class="min-w-0 whitespace-normal px-1" @click="lookAt(target.x, target.y)">
                                {{ target.label }}
                            </Button>

                            <!-- Clear look -->
                            <Button type="button" size="sm" variant="secondary" :disabled="!canExpress" class="min-w-0 whitespace-normal px-1" @click="clearAttention">
                                Clear look
                            </Button>
                        </div>
                    </CollapsibleContent>
                </Collapsible>

                <!-- Shape -->
                <Collapsible :open="expanded.shape" @update:open="setSectionOpen('shape', $event)">
                    <CollapsibleTrigger class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">

                        <!-- Shape -->
                        <Caption>Shape</Caption>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <div class="grid gap-2 pt-2">

                            <!-- Shape instructions -->
                            <Textarea v-model="shapeInstruction" aria-label="Character or shape JSON" aria-describedby="lumi-shape-status lumi-shape-error" :aria-invalid="Boolean(shapeError)" :maxlength="524288" :spellcheck="false" placeholder="Paste character or shape JSON" class="h-40 max-h-72 resize-y field-sizing-fixed font-mono text-xs" @update:model-value="clearShapeError" />
                            <div class="grid grid-cols-3 gap-1">

                                <!-- Apply -->
                                <Button type="button" size="sm" variant="primary" :disabled="!canApplyShape || !shapeInstruction.trim()" @click="applyShape">
                                    Apply
                                </Button>

                                <!-- Restore -->
                                <Button type="button" size="sm" variant="secondary" :disabled="!canResetShape" @click="resetShape">
                                    Restore
                                </Button>
                            </div>
                            <p id="lumi-shape-status" role="status" class="text-xs text-foreground-muted">{{ shapeStatus }}</p>
                        </div>
                    </CollapsibleContent>
                </Collapsible>

                <!-- Animation -->
                <Collapsible v-if="state.abilities.blink || state.playback !== 'none'" :open="expanded.animation" @update:open="setSectionOpen('animation', $event)">
                    <CollapsibleTrigger class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">

                        <!-- Animations -->
                        <Caption>Animations</Caption>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <div class="grid gap-2 pt-2">
                            <div class="grid grid-cols-3 gap-1">

                                <!-- Blink -->
                                <Button v-if="state.abilities.blink" type="button" size="sm" variant="secondary" :disabled="!canExpress || state.reducedMotion || state.blinking" @click="blinkCharacter">
                                    Blink
                                </Button>

                                <!-- Replay -->
                                <Button v-if="state.playback !== 'none'" type="button" size="sm" variant="secondary" :disabled="!canReplay" @click="replayAnimation">
                                    Replay
                                </Button>

                                <!-- Pause -->
                                <Button v-if="state.playback !== 'none'" type="button" size="sm" variant="secondary" :disabled="!canReplay || state.playback !== 'playing'" @click="pauseAnimation">
                                    Pause
                                </Button>

                                <!-- Resume -->
                                <Button v-if="state.playback !== 'none'" type="button" size="sm" variant="secondary" :disabled="!canReplay || state.playback !== 'paused'" @click="resumeAnimation">
                                    Resume
                                </Button>
                            </div>
                            <p v-if="state.playback !== 'none'" role="status" class="text-xs text-foreground-muted">{{ state.playback === 'finished' && state.reducedMotion ? 'Finished immediately for reduced motion.' : state.playback }}</p>
                        </div>
                    </CollapsibleContent>
                </Collapsible>
            </CardContent>
        </Card>
    </div>
</template>
