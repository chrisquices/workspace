<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, shallowRef} from 'vue';
import DraggableCard from '#lumi/DraggableCard.vue';
import {usePlaygroundSections} from '#lumi/sections';
import {Button} from 'workspace-packages/ui/button';
import {Caption} from 'workspace-packages/ui/caption';
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from 'workspace-packages/ui/collapsible';
import {Textarea} from 'workspace-packages/ui/textarea';
import {Input} from 'workspace-packages/ui/input';
import {Label} from 'workspace-packages/ui/label';
import type {LumiObjectEngine, LumiError, LumiExpression, LumiState} from 'workspace-packages/ui-engines/lumi';

const props = defineProps<{engine: LumiObjectEngine; title: string; slotIndex: number; active: boolean; canvasTarget: boolean; characters: {id: string; label: string; instruction: unknown}[]; reportError: (error: LumiError) => void}>();
const emit = defineEmits<{activate: []; remove: []; raise: []; lower: []}>();
const state = shallowRef(props.engine.getState());
const {expanded, setSectionOpen} = usePlaygroundSections(`lumi.playground.sections.${props.engine.id}`,
    {object: true, companion: true, characters: false, expressions: true, movement: false, attention: false, shape: false, animation: false},
    props.engine.id === 'object-1' ? 'lumi.playground.sections' : undefined);
const shapeInstruction = ref('');
const shapeError = ref('');
const targetX = ref<string | number>(50);
const targetY = ref<string | number>(35);
const target = computed(function () {
    if (String(targetX.value).trim() === '' || String(targetY.value).trim() === '') {
        return null;
    }

    const x = Number(targetX.value);
    const y = Number(targetY.value);
    return Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= 100 && y >= 0 && y <= 100 ? {x: x, y: y} : null;
});
const ready = computed(function () {return state.value.status === 'ready';});
const canMove = computed(function () {return ready.value && state.value.fitsViewport && state.value.movementFitsViewport && !state.value.morphing && !state.value.reducedMotion && (!state.value.bouncing || state.value.moving);});
const canBounce = computed(function () {return canMove.value && !state.value.moving && !state.value.bouncing && (state.value.mode === 'void' || state.value.locomotion === 'grounded');});
const canFloat = computed(function () {return ready.value && state.value.mode === 'companion' && state.value.abilities.move && state.value.fitsViewport && !state.value.morphing;});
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
let unsubscribe: (() => void) | null = null;

function syncState(value: LumiState): void {
    state.value = value;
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

function floatToTarget(): void {
    if (!target.value) return;
    const current = props.engine.getState();
    props.engine.floatTo(current.width * target.value.x / 100, current.height * target.value.y / 100);
}

function lookAtTarget(): void {
    if (!target.value) return;
    const current = props.engine.getState();
    props.engine.lookAt(current.width * target.value.x / 100, current.height * target.value.y / 100);
}

function land(): void {
    props.engine.land();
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
    unsubscribe = props.engine.subscribe(syncState);
    syncState(props.engine.getState());
});

onBeforeUnmount(function () {
    unsubscribe?.();
});
</script>

<template>
    <DraggableCard :title="props.title" :slot-index="props.slotIndex" :active="props.active" :report-error="props.reportError" @activate="emit('activate')">

        <!-- Object -->
        <Collapsible :open="expanded.object" @update:open="setSectionOpen('object', $event)">
            <CollapsibleTrigger class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">

                <!-- Object -->
                <Caption>Object</Caption>
            </CollapsibleTrigger>

            <CollapsibleContent>
                <div class="grid grid-cols-3 gap-1 pt-2">

                    <!-- Use canvas -->
                    <Button type="button" size="sm" :variant="props.canvasTarget ? 'primary' : 'secondary'" :aria-pressed="props.canvasTarget" @click="emit('activate')">
                        {{ state.mode === 'void' ? 'Use canvas' : 'Select' }}
                    </Button>

                    <!-- Bring front -->
                    <Button type="button" size="sm" variant="secondary" @click="emit('raise')">
                        Bring front
                    </Button>

                    <!-- Send back -->
                    <Button type="button" size="sm" variant="secondary" @click="emit('lower')">
                        Send back
                    </Button>

                    <!-- Remove object -->
                    <Button type="button" size="sm" variant="secondary" @click="emit('remove')">
                        Remove object
                    </Button>
                </div>
            </CollapsibleContent>
        </Collapsible>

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
        <p v-if="shapeError" :id="`${props.engine.id}-shape-error`" role="alert" class="text-xs text-destructive">{{ shapeError }}</p>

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
        <Collapsible v-if="state.mode === 'void' && (state.abilities.move || state.abilities.bounce)" :open="expanded.movement" @update:open="setSectionOpen('movement', $event)">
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

        <!-- Companion -->
        <Collapsible v-if="state.mode === 'companion'" :open="expanded.companion" @update:open="setSectionOpen('companion', $event)">
            <CollapsibleTrigger class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">

                <!-- Companion -->
                <Caption>Companion</Caption>
            </CollapsibleTrigger>

            <CollapsibleContent>
                <div class="grid gap-2 pt-2">
                    <p class="text-xs text-foreground-muted capitalize">{{ state.locomotion }}{{ state.moving ? ' · Moving' : '' }}</p>
                    <div class="grid grid-cols-2 gap-2">
                        <div class="grid gap-1">
                            <Label :for="`${props.engine.id}-target-x`">Across (%)</Label>

                            <!-- Across -->
                            <Input
                                :id="`${props.engine.id}-target-x`"
                                type="number"
                                v-model="targetX"
                                :min="0"
                                :max="100"
                                :step="1" />
                        </div>
                        <div class="grid gap-1">
                            <Label :for="`${props.engine.id}-target-y`">Down (%)</Label>

                            <!-- Down -->
                            <Input
                                :id="`${props.engine.id}-target-y`"
                                type="number"
                                v-model="targetY"
                                :min="0"
                                :max="100"
                                :step="1" />
                        </div>
                    </div>
                    <p v-if="!target" role="status" class="text-xs text-destructive">Enter coordinates between 0 and 100.</p>
                    <div class="grid grid-cols-3 gap-1">

                        <!-- Float to point -->
                        <Button v-if="state.abilities.move" type="button" size="sm" variant="secondary" :disabled="!canFloat || !target" class="min-w-0 whitespace-normal px-1" @click="floatToTarget">
                            Float to point
                        </Button>

                        <!-- Look at point -->
                        <Button v-if="state.abilities.attention" type="button" size="sm" variant="secondary" :disabled="!canExpress || !target" class="min-w-0 whitespace-normal px-1" @click="lookAtTarget">
                            Look at point
                        </Button>

                        <!-- Return to ground -->
                        <Button v-if="state.abilities.move" type="button" size="sm" variant="secondary" :disabled="!canFloat || !state.ground || state.locomotion === 'grounded'" class="min-w-0 whitespace-normal px-1" @click="land">
                            Return to ground
                        </Button>

                        <!-- Ground left -->
                        <Button v-if="state.abilities.move" type="button" size="sm" variant="secondary" :disabled="!canMove || state.locomotion !== 'grounded'" class="min-w-0 whitespace-normal px-1" @click="moveLumi(-1, 0)">
                            Ground left
                        </Button>

                        <!-- Ground right -->
                        <Button v-if="state.abilities.move" type="button" size="sm" variant="secondary" :disabled="!canMove || state.locomotion !== 'grounded'" class="min-w-0 whitespace-normal px-1" @click="moveLumi(1, 0)">
                            Ground right
                        </Button>

                        <!-- Bounce -->
                        <Button v-if="state.abilities.bounce" type="button" size="sm" variant="secondary" :disabled="!canBounce" class="min-w-0 whitespace-normal px-1" @click="bounceLumi">
                            Bounce
                        </Button>
                    </div>
                    <p class="text-xs text-foreground-muted">Coordinates are percentages of the viewport. Destinations near an edge keep the whole character in view.</p>
                </div>
            </CollapsibleContent>
        </Collapsible>
        <Teleport to="#lumi-markers">
            <div v-if="state.mode === 'companion' && props.active && target" class="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-black/70 px-2 py-1 text-xs text-white" :style="{left: `${target.x}%`, top: `${target.y}%`}">
                Target
            </div>
        </Teleport>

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
                    <Textarea v-model="shapeInstruction" aria-label="Character or shape JSON" :aria-describedby="`${props.engine.id}-shape-status ${props.engine.id}-shape-error`" :aria-invalid="Boolean(shapeError)" :maxlength="524288" :spellcheck="false" placeholder="Paste character or shape JSON" class="h-40 max-h-72 resize-y field-sizing-fixed font-mono text-xs" @update:model-value="clearShapeError" />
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
                    <p :id="`${props.engine.id}-shape-status`" role="status" class="text-xs text-foreground-muted">{{ shapeStatus }}</p>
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
    </DraggableCard>
</template>
