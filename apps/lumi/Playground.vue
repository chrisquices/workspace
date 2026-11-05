<script setup lang="ts">
import {computed, markRaw, onBeforeUnmount, onMounted, ref, shallowRef} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {Caption} from 'workspace-packages/ui/caption';
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from 'workspace-packages/ui/collapsible';
import {Textarea} from 'workspace-packages/ui/textarea';
import CharacterCard from '#lumi/CharacterCard.vue';
import DraggableCard from '#lumi/DraggableCard.vue';
import CompanionDemo from '#lumi/CompanionDemo.vue';
import {usePlaygroundSections} from '#lumi/sections';
import type {LumiEngine, LumiError, LumiMode, LumiSceneState} from 'workspace-packages/ui-engines/lumi';

const props = defineProps<{engine: LumiEngine; characters: {id: string; label: string; instruction: unknown}[]; reportError: (error: LumiError) => void}>();
const emit = defineEmits<{selectObject: [id: string | null]}>();
const state = shallowRef(props.engine.getState());
const selectedId = ref<string | null>(null);
const activePanel = ref('scene');
const error = ref('');
const definition = ref('');
const {expanded, setSectionOpen} = usePlaygroundSections('lumi.playground.sections.scene', {environment: true, add: true, objects: true, shape: false});
const slots = new Map<string, number>();
let nextSlot = 1;
let nextId = 0;
let unsubscribe: (() => void) | null = null;
const canAdd = computed(function () {return state.value.status === 'ready' && !state.value.hidden && state.value.width > 0 && state.value.height > 0 && state.value.objects.length < state.value.maxObjects;});
const cards = computed(function () {
    return state.value.objects.map(function (object) {
        const peers = state.value.objects.filter(function (other) {return other.label === object.label;})
            .sort(function (first, second) {return (slots.get(first.id) ?? 0) - (slots.get(second.id) ?? 0);});
        const ordinal = peers.findIndex(function (other) {return other.id === object.id;}) + 1;
        const engine = props.engine.getObject(object.id);
        return {id: object.id, title: peers.length > 1 ? `${object.label} ${ordinal}` : object.label,
            slotIndex: slots.get(object.id) ?? 1, engine: engine ? markRaw(engine) : null};
    }).sort(function (first, second) {return first.slotIndex - second.slotIndex;});
});
const selectedTitle = computed(function () {return cards.value.find(function (card) {return card.id === selectedId.value;})?.title ?? 'None';});

function syncState(value: LumiSceneState): void {
    for (const object of value.objects) {
        if (!slots.has(object.id)) slots.set(object.id, nextSlot++);
    }

    for (const id of slots.keys()) {
        if (!value.objects.some(function (object) {return object.id === id;})) {
            slots.delete(id);
        }
    }

    state.value = value;

    if (!value.objects.some(function (object) {return object.id === selectedId.value;})) {
        selectedId.value = value.objects[0]?.id ?? null;
        emit('selectObject', selectedId.value);
    }

    if (activePanel.value !== 'scene' && !slots.has(activePanel.value)) {
        activePanel.value = 'scene';
    }
}

function activateObject(id: string): void {
    if (!props.engine.getObject(id)) return;
    selectedId.value = id;
    activePanel.value = id;
    emit('selectObject', id);
}

function activateScene(): void {
    activePanel.value = 'scene';
}

function setMode(mode: LumiMode): void {
    props.engine.config.mode = mode;
}

function setGround(ground: boolean): void {
    props.engine.config.ground = ground;
}

function addDefinition(instruction: unknown): void {
    error.value = '';
    const current = props.engine.getState();
    let id: string;
    do {id = `object-${++nextId}`;} while (props.engine.getObject(id));

    try {
        const object = props.engine.addObject({
            id: id, definition: instruction, x: current.width / 2, y: current.height * 0.64,
            layer: current.objects.reduce(function (maximum, entry) {return Math.max(maximum, entry.layer);}, -1) + 1,
        });

        if (!object) {
            error.value = 'Wait until the scene is visible and ready, or remove an object to make room.';
            return;
        }

        activateObject(object.id);
    } catch (cause) {
        error.value = cause instanceof Error ? cause.message : 'The object could not be added.';
    }
}

function addShape(): void {
    addDefinition(definition.value);
}

function removeObject(id: string): void {
    props.engine.removeObject(id);
}

function changeLayer(id: string, direction: number): void {
    const current = props.engine.getState();
    const layers = current.objects.map(function (object) {return object.layer;});
    props.engine.getObject(id)?.setLayer(direction > 0 ? Math.max(...layers) + 1 : Math.min(...layers) - 1);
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
    <div class="pointer-events-none absolute inset-0">
        <Teleport to="#companion-demo">
            <CompanionDemo v-show="state.mode === 'companion'" />
        </Teleport>
        <DraggableCard title="Scene" :slot-index="0" :active="activePanel === 'scene'" :report-error="props.reportError" @activate="activateScene">

            <!-- Environment -->
            <Collapsible :open="expanded.environment" @update:open="setSectionOpen('environment', $event)">
                <CollapsibleTrigger class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">

                    <!-- Environment -->
                    <Caption>Environment</Caption>
                </CollapsibleTrigger>

                <CollapsibleContent>
                    <div class="grid grid-cols-3 gap-1 pt-2">

                        <!-- Void -->
                        <Button type="button" size="sm" :variant="state.mode === 'void' ? 'primary' : 'secondary'" :aria-pressed="state.mode === 'void'" @click="setMode('void')">
                            Void
                        </Button>

                        <!-- Companion -->
                        <Button type="button" size="sm" :variant="state.mode === 'companion' ? 'primary' : 'secondary'" :aria-pressed="state.mode === 'companion'" @click="setMode('companion')">
                            Companion
                        </Button>

                        <!-- Ground -->
                        <Button type="button" size="sm" :variant="state.ground ? 'primary' : 'secondary'" :aria-pressed="state.ground" :disabled="state.mode !== 'companion'" @click="setGround(!state.ground)">
                            Ground {{ state.ground ? 'on' : 'off' }}
                        </Button>
                    </div>
                    <p class="pt-2 text-xs text-foreground-muted">{{ state.mode === 'void' ? 'The original scene, with all character controls.' : 'Use each character’s Companion section. Clicks pass through to the demo workspace.' }}</p>
                </CollapsibleContent>
            </Collapsible>

            <!-- Add objects -->
            <Collapsible :open="expanded.add" @update:open="setSectionOpen('add', $event)">
                <CollapsibleTrigger class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">

                    <!-- Add objects -->
                    <Caption>Add objects</Caption>
                </CollapsibleTrigger>

                <CollapsibleContent>
                    <div class="grid grid-cols-3 gap-1 pt-2">

                        <!-- Add character -->
                        <Button v-for="character in props.characters" :key="character.id" type="button" size="sm" variant="secondary" :disabled="!canAdd" class="min-w-0 whitespace-normal px-1" @click="addDefinition(character.instruction)">
                            Add {{ character.label }}
                        </Button>
                    </div>
                    <p class="pt-2 text-xs text-foreground-muted">{{ state.objects.length }} / {{ state.maxObjects }} objects</p>
                </CollapsibleContent>
            </Collapsible>

            <!-- Objects -->
            <Collapsible :open="expanded.objects" @update:open="setSectionOpen('objects', $event)">
                <CollapsibleTrigger class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">

                    <!-- Objects -->
                    <Caption>Objects</Caption>
                </CollapsibleTrigger>

                <CollapsibleContent>
                    <div class="grid grid-cols-3 gap-1 pt-2">

                        <!-- Object -->
                        <Button v-for="card in cards" :key="card.id" type="button" size="sm" :variant="selectedId === card.id ? 'primary' : 'secondary'" :aria-pressed="selectedId === card.id" class="min-w-0 whitespace-normal px-1" @click="activateObject(card.id)">
                            {{ card.title }}
                        </Button>
                    </div>
                    <p class="pt-2 text-xs text-foreground-muted">{{ state.mode === 'void' ? 'Canvas clicks, arrow keys, and pointer attention control' : 'Selected character' }}: {{ selectedTitle }}.</p>
                </CollapsibleContent>
            </Collapsible>

            <!-- Add from JSON -->
            <Collapsible :open="expanded.shape" @update:open="setSectionOpen('shape', $event)">
                <CollapsibleTrigger class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">

                    <!-- Add from JSON -->
                    <Caption>Add from JSON</Caption>
                </CollapsibleTrigger>

                <CollapsibleContent>
                    <div class="grid gap-2 pt-2">

                        <!-- Object definition -->
                        <Textarea v-model="definition" aria-label="New object character or shape JSON" aria-describedby="lumi-scene-error" :aria-invalid="Boolean(error)" :maxlength="524288" :spellcheck="false" placeholder="Paste character or shape JSON" class="h-40 max-h-72 resize-y field-sizing-fixed font-mono text-xs" />
                        <div class="grid grid-cols-3 gap-1">

                            <!-- Add object -->
                            <Button type="button" size="sm" variant="primary" :disabled="!canAdd || !definition.trim()" @click="addShape">
                                Add object
                            </Button>
                        </div>
                    </div>
                </CollapsibleContent>
            </Collapsible>
            <p v-if="error" id="lumi-scene-error" role="alert" class="text-xs text-destructive">{{ error }}</p>
        </DraggableCard>
        <template v-for="card in cards" :key="card.id">
            <CharacterCard v-if="card.engine" :engine="card.engine" :title="card.title" :slot-index="card.slotIndex" :active="activePanel === card.id" :canvas-target="selectedId === card.id" :characters="props.characters" :report-error="props.reportError" @activate="activateObject(card.id)" @remove="removeObject(card.id)" @raise="changeLayer(card.id, 1)" @lower="changeLayer(card.id, -1)" />
        </template>
    </div>
</template>
