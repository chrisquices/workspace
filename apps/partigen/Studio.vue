<script setup lang="ts">
import {markRaw, onBeforeUnmount, onMounted, ref, shallowRef} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {Caption} from 'workspace-packages/ui/caption';
import {Collapsible, CollapsibleContent, CollapsibleTrigger} from 'workspace-packages/ui/collapsible';
import {Input} from 'workspace-packages/ui/input';
import {Textarea} from 'workspace-packages/ui/textarea';
import {getPaintPlacement} from 'workspace-packages/ui-engines/partigen/painting';
import {createPartigen} from 'workspace-packages/ui-engines/partigen';
import {loadPartigenPixiRenderer} from 'workspace-packages/ui-engines/partigen/pixi';
import type {PaintBrushMode, PaintPlan, PaintResolution, PartigenEngine, PartigenError, PartigenSceneState, PartigenRaster} from 'workspace-packages/ui-engines/partigen';
import {usePaintView} from '#partigen/view';
import {useLiveTake} from '#partigen/take';
import {usePaintExport} from '#partigen/export';
import StoryDesk from '#partigen/StoryDesk.vue';
import type {StoryShot} from 'workspace-packages/ui-engines/partigen/story';
import PaintTimeline from '#partigen/PaintTimeline.vue';
import DraggableCard from '#partigen/DraggableCard.vue';
import Playground from '#partigen/Playground.vue';
import {characters} from '#partigen/characters';
import {usePlaygroundSections} from '#partigen/sections';
import {parsePaintPass, parsePaintPlan} from 'workspace-packages/ui-engines/partigen/paint-plan';
import {getReferencePlan, prepareReference, readReference} from '#partigen/reference';
import cartographer from '#partigen/paintings/the-star-cartographer.json';
import silver from '#partigen/paintings/silver-in-ochre.json';
import landscape from '#partigen/paintings/mist-and-gold.json';
import landscapeUrl from '#partigen/paintings/mist-and-gold.png';
import enhancedLandscapeUrl from '#partigen/paintings/mist-and-gold-enhanced.png';
import tide from '#partigen/paintings/tide.json';

const host = ref<HTMLElement | null>(null);
const brushOutline = ref<HTMLElement | null>(null);
const engine = shallowRef<PartigenEngine | null>(null);
const {pan, start: startPan, move: movePan, end: endPan, setZoom} = usePaintView(engine);
const {start: recordTake, stop: stopTake, recording, finishing, elapsed: takeTime, error: takeError, result: takeResult} = useLiveTake(engine);
const {save: saveExport, cancel: cancelExport, progress: exportProgress, result: exportResult, error: exportError} = usePaintExport(engine);
const state = shallowRef<PartigenSceneState | null>(null);
const studioOpen = ref(false);
const storyOpen = ref(false);
const hasOpenedStory = ref(false);
let resumeAfterStory = false;
const objectsOpen = ref(false);
const draft = ref('');
const error = ref('');
const loading = ref(false);
const referenceName = ref('');
const enhanced = ref(true);
const preparation = ref('');
const hasReference = ref(false);
const hasTransparency = ref(false);
let activePlan: PaintPlan | undefined;
let original: PartigenRaster | undefined;
let cachedEnhancement: PartigenRaster | undefined;
let isWallpaper = false;
let cancellation: AbortController | undefined;
const resolutions = [{id: 'original', label: 'Original'}, {id: 'hd', label: 'HD'}, {id: 'full-hd', label: 'Full HD'}] as const;
const {expanded, setSectionOpen} = usePlaygroundSections('partigen.paint.sections', {timeline: true, export: false, brush: true, resolution: false, source: true, instructions: false});
let reference: PartigenRaster | undefined;
let request = 0;
let initialized = false;
let unsubscribe: (() => void) | undefined;

function reportError(value: PartigenError): void {
    error.value = value.message;
}

function syncState(value: PartigenSceneState): void {
    state.value = value;

    if (initialized || !engine.value || value.status !== 'ready' || value.hidden || value.width < 24 || value.height < 24) {
        return;
    }

    initialized = true;
    const dango = characters.find(function (character) {return character.id === 'dango';});

    try {
        if (!dango) throw new Error(`The dango asset is missing.`);
        const margin = 8 + Math.min(1, Math.min(value.width, value.height) / 280) * 75;
        engine.value.addObject({id: 'dango', definition: dango.instruction,
            x: Math.max(Math.min(value.width / 2, margin), value.width * 0.18),
            y: Math.min(Math.max(value.height / 2, value.height - margin), value.height * 0.81)});
    } catch (cause) {
        error.value = cause instanceof Error ? cause.message : 'The foreground object could not load.';
    }
}

function beginRequest(): number {
    request++;
    cancellation?.abort();
    cancellation = new AbortController();
    loading.value = true;
    error.value = '';
    preparation.value = 'Opening reference…';
    return request;
}

function cancelPreparation(): void {
    request++;
    cancellation?.abort();
    loading.value = false;
    preparation.value = '';
}

async function applyReference(source: PartigenRaster, plan: PaintPlan, name: string, wallpaper: boolean,
    useEnhancement: boolean, version: number, fill = false, mask?: PartigenRaster): Promise<void> {
    let prepared = source;

    if (useEnhancement) {
        preparation.value = 'Preparing reference…';

        if (!fill && source === original && cachedEnhancement) {
            prepared = cachedEnhancement;
        } else if (!fill && wallpaper) {
            prepared = await readReference(enhancedLandscapeUrl);
        } else {
            prepared = await prepareReference(source, fill, mask, cancellation!.signal, function (fraction) {
                if (version === request) {
                    preparation.value = `Enhancing reference · ${Math.round(fraction * 100)}%`;
                }
            });
        }
    }

    if (version !== request || !engine.value) return;

    preparation.value = 'Mixing sand layers…';
    const loaded = await engine.value.loadPainting(plan, prepared, {signal: cancellation!.signal, onProgress: function (pass, count) {
        if (version === request) {
            preparation.value = `Mixing sand layers · ${pass} / ${count}`;
        }
    }});
    if (version !== request) return;

    if (!loaded) {
        throw new Error(`The painting renderer is unavailable.`);
    }

    if (source !== original) cachedEnhancement = undefined;
    if (useEnhancement && !fill) cachedEnhancement = prepared;
    const changed = source !== original;
    original = source;
    reference = prepared;
    activePlan = plan;
    referenceName.value = name;
    hasReference.value = true;

    if (changed) {
        hasTransparency.value = source.pixels.some(function (value, index) {return index % 4 === 3 && value < 255;});
    }

    enhanced.value = useEnhancement;
    isWallpaper = wallpaper;
    preparation.value = `${prepared.width} × ${prepared.height} · ${fill ? 'Filled and enhanced' : useEnhancement ? 'Enhanced' : 'Original'}`;
    if (changed) draft.value = JSON.stringify(plan, null, 2);
}

async function loadImage(url: string, name: string, wallpaper: boolean, enhance = enhanced.value): Promise<void> {
    const version = beginRequest();
    try {
        const source = await readReference(url);
        if (version !== request) return;
        const plan = parsePaintPlan(wallpaper ? landscape : getReferencePlan(name, source));
        try {
            await applyReference(source, plan, name, wallpaper, enhance, version);
        } catch (cause) {
            if (version !== request || !enhance) throw cause;
            await applyReference(source, plan, name, wallpaper, false, version);

            if (version === request) {
                error.value = `Showing the original. ${cause instanceof Error ? cause.message : 'Enhancement failed.'}`;
            }
        }
    } catch (cause) {
        if (version === request) {
            error.value = cause instanceof Error ? cause.message : 'Could not open this reference.';
            preparation.value = '';
        }
    } finally {
        if (version === request) loading.value = false;
    }
}

async function setPreparation(useEnhancement: boolean, fill = false, maskFile?: File): Promise<void> {
    if (!original || !activePlan) return;
    const version = beginRequest();
    const url = maskFile ? URL.createObjectURL(maskFile) : undefined;
    try {
        const mask = url ? await readReference(url) : undefined;
        if (version !== request) return;
        await applyReference(original, activePlan, referenceName.value, isWallpaper, useEnhancement, version, fill, mask);
    } catch (cause) {
        if (version === request) {
            error.value = cause instanceof Error ? cause.message : 'Reference preparation failed.';
            preparation.value = '';
        }
    } finally {
        if (url) URL.revokeObjectURL(url);
        if (version === request) loading.value = false;
    }
}

function importMask(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) void setPreparation(true, true, file);
}

function loadPortrait(): void {
    void loadImage(new URL('./paintings/2b.png', import.meta.url).href, '2B', false, false);
}

function loadWallpaper(): void {
    void loadImage(landscapeUrl, 'Mist and Gold', true, true);
}

async function importReference(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
        await loadImage(url, file.name.replace(/\.[^.]+$/, ''), false);
    } finally {
        URL.revokeObjectURL(url);
    }
}

function applyInstructions(append: boolean, source: PartigenRaster | null = reference ?? null): boolean {
    cancelPreparation();
    error.value = '';

    try {
        if (append) {
            const pass = parsePaintPass(draft.value);

            if (!activePlan || !engine.value?.appendPaintingPass(pass)) {
                throw new Error(`Start a painting before appending a pass.`);
            }

            activePlan = {...activePlan, passes: [...activePlan.passes, pass]};
        } else {
            const plan = parsePaintPlan(draft.value);

            if (!engine.value?.setPainting(plan, source ?? undefined)) {
                throw new Error(`The painting renderer is unavailable.`);
            }

            activePlan = plan;
        }

        return true;
    } catch (cause) {
        error.value = cause instanceof Error ? cause.message : 'The painting could not load.';
        return false;
    }
}

async function loadPathPainting(instruction: unknown): Promise<void> {
    const version = beginRequest();
    try {
        const plan = parsePaintPlan(instruction);
        const loaded = await engine.value?.loadPainting(plan, undefined, {signal: cancellation!.signal, onProgress: function (pass, count) {
            if (version === request) preparation.value = `Mixing sand layers · ${pass} / ${count}`;
        }});
        if (version !== request) return;
        if (!loaded) throw new Error('The painting renderer is unavailable.');
        activePlan = plan;
        draft.value = JSON.stringify(plan, null, 2);
        reference = original = cachedEnhancement = undefined;
        hasReference.value = hasTransparency.value = enhanced.value = false;
        isWallpaper = false;
        preparation.value = '';
        referenceName.value = 'Painted from paths';
    } catch (cause) {
        if (version === request) error.value = cause instanceof Error ? cause.message : 'Could not open the path painting.';
    } finally {
        if (version === request) loading.value = false;
    }
}

function togglePlayback(): void {
    if (state.value?.painting?.status === 'paused') engine.value?.playPainting();
    else engine.value?.pausePainting();
}

function moveCursor(event: PointerEvent): void {
    movePan(event);
    const outline = brushOutline.value;
    const scene = state.value;
    if (!outline || !scene?.painting || !host.value) return;
    const bounds = host.value.getBoundingClientRect();
    const x = event.clientX - bounds.left, y = event.clientY - bounds.top;
    const placement = getPaintPlacement(scene.width, scene.height, scene.painting);
    outline.hidden = pan.value || event.altKey || event.pointerType === 'touch' || x < placement.left || y < placement.top
        || x >= placement.left + scene.painting.width * placement.scale || y >= placement.top + scene.painting.height * placement.scale;

    if (!outline.hidden) {
        outline.style.transform = `translate3d(${x - scene.brushRadius}px, ${y - scene.brushRadius}px, 0)`;
    }
}

function hideCursor(): void {
    if (brushOutline.value) brushOutline.value.hidden = true;
}

function setBrushMode(mode: PaintBrushMode): void {
    if (engine.value) engine.value.config.brushMode = mode;
}

function setBrushDepth(depth: 'surface' | 'all'): void {
    if (engine.value) engine.value.config.brushDepth = depth;
}

function setBrushRadius(value: string | number): void {
    if (engine.value) {
        engine.value.config.brushRadius = Number(value);
    }
}

function setResolution(value: PaintResolution): void {
    if (!engine.value) return;
    engine.value.config.paintResolution = value;
}

function getStorySource() {
    return activePlan && {plan: activePlan, reference: reference, elapsedMs: state.value?.painting?.elapsedMs ?? 0} || null;
}

async function loadShot(shot: StoryShot, source?: PartigenRaster): Promise<void> {
    const version = beginRequest();
    try {
        const loaded = await engine.value?.loadPainting(shot.plan, source, {signal: cancellation!.signal, onProgress: function (pass, count) {
            if (version === request) {
                preparation.value = `Opening shot · ${pass} / ${count}`;
            }
        }});
        if (version !== request) return;

        if (!loaded || !engine.value) {
            throw new Error('The painting is unavailable.');
        }

        preparation.value = '';
        activePlan = shot.plan;
        draft.value = JSON.stringify(shot.plan, null, 2);
        reference = original = source;
        cachedEnhancement = undefined;
        hasReference.value = Boolean(source);
        hasTransparency.value = Boolean(source?.pixels.some(function (value, index) {return index % 4 === 3 && value < 255;}));
        referenceName.value = source ? 'Saved story reference' : 'Painted from paths';
        enhanced.value = false;
        isWallpaper = false;
        storyOpen.value = false;
        studioOpen.value = true;
        engine.value.seekPainting(shot.startMs);
    } catch (cause) {
        if (version === request) {
            error.value = cause instanceof Error ? cause.message : 'Could not open this shot.';
        }
    } finally {
        if (version === request) loading.value = false;
    }
}

function syncStoryPreview(active: boolean): void {
    if (active) resumeAfterStory = engine.value?.pausePainting() ?? false;
    else if (resumeAfterStory) {
        engine.value?.playPainting();
        resumeAfterStory = false;
    }
}

function toggleStory(): void {
    hasOpenedStory.value = true;
    objectsOpen.value = studioOpen.value = false;
    storyOpen.value = !storyOpen.value;
}

function toggleStudio(): void {
    storyOpen.value = objectsOpen.value = false;
    studioOpen.value = !studioOpen.value;
}

onMounted(function () {
    if (!host.value) return;
    const colors = getComputedStyle(document.documentElement);
    engine.value = markRaw(createPartigen({element: host.value, config: {renderer: loadPartigenPixiRenderer, paintResolution: 'full-hd',
        backgroundColor: colors.getPropertyValue('--partigen-paper').trim(), characterColor: colors.getPropertyValue('--partigen-grain').trim(),
        onError: reportError}}));
    unsubscribe = engine.value.subscribe(syncState);
    syncState(engine.value.getState());
    void loadPathPainting(cartographer);
});

onBeforeUnmount(function () {
    cancelPreparation();
    unsubscribe?.();
    engine.value?.destroy();
    engine.value = null;
    reference = undefined;
});
</script>

<template>
    <div class="paint-room">
        <div ref="host" class="paint-stage" :class="{'paint-pan': pan}" aria-label="Partigen sand painting" @pointerdown.capture="startPan" @pointermove.capture="moveCursor" @pointerleave="hideCursor" @pointerup.capture="endPan" @pointercancel.capture="endPan" @lostpointercapture.capture="endPan">
            <span ref="brushOutline" hidden aria-hidden="true" class="brush-outline" :style="{width: (state?.brushRadius ?? 36) * 2 + 'px', height: (state?.brushRadius ?? 36) * 2 + 'px'}"></span>
        </div>
        <div class="studio-bar grid grid-cols-4 gap-1" aria-label="Painting playback">

            <!-- Playback -->
            <Button type="button" size="sm" variant="secondary" :disabled="!state?.painting || state.painting.status === 'finished'" @click="togglePlayback">
                {{ state?.painting?.status === 'paused' ? 'Play' : 'Pause' }}
            </Button>

            <!-- Replay -->
            <Button type="button" size="sm" variant="secondary" :disabled="!state?.painting" @click="engine?.replayPainting()">
                Replay
            </Button>

            <!-- Story -->
            <Button type="button" size="sm" variant="secondary" :aria-expanded="storyOpen" @click="toggleStory">
                Story
            </Button>

            <!-- Studio -->
            <Button type="button" size="sm" variant="primary" :aria-expanded="studioOpen" @click="toggleStudio">
                Studio
            </Button>
        </div>
        <div v-if="recording" class="take-status">

            <!-- Stop take -->
            <Button type="button" size="sm" variant="primary" :disabled="finishing" @click="stopTake">
                Stop take · {{ Math.floor(takeTime / 1000) }} s
            </Button>
        </div>
        <div v-if="!recording && !studioOpen && !storyOpen && takeResult" class="take-status take-download">
            <a :href="takeResult.url" :download="takeResult.name">Download live take</a>
        </div>
        <div v-if="loading && !studioOpen" class="studio-progress" role="status">{{ preparation }}</div>
        <div v-if="state?.painting" class="paint-credit">
            <p>Partigen</p>
            <h1>{{ state.painting.title }}</h1>
            <p>{{ state.painting.pass }} / {{ state.painting.count }} · {{ state.painting.status === 'finished' ? 'Settled' : state.painting.label }}</p>
            <p>{{ pan ? 'Drag to pan. Turn off Pan to scatter sand.' : state.brushDepth === 'surface' ? 'Drag the top layer. Shift-drag to reach the paper.' : 'Drag through all layers to reach the paper.' }}</p>
            <progress aria-label="Painting progress" :max="state.painting.durationMs" :value="state.painting.elapsedMs"></progress>
        </div>
        <div v-if="studioOpen" class="pointer-events-none absolute inset-0 z-20">
            <DraggableCard title="Painting studio" :slot-index="0" active :report-error="reportError">

                <!-- Timeline -->
                <Collapsible :open="expanded.timeline" @update:open="setSectionOpen('timeline', $event)">
                    <CollapsibleTrigger class="w-full cursor-pointer text-left">

                        <!-- Timeline -->
                        <Caption>Timeline</Caption>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <PaintTimeline v-if="state?.painting && engine" :painting="state.painting" :engine="engine" />
                    </CollapsibleContent>
                </Collapsible>

                <!-- Sand brush -->
                <Collapsible :open="expanded.brush" @update:open="setSectionOpen('brush', $event)">
                    <CollapsibleTrigger class="w-full cursor-pointer text-left">

                        <!-- Sand brush -->
                        <Caption>Sand brush</Caption>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <div v-if="state" class="grid gap-2 pt-2">
                            <div class="grid grid-cols-3 gap-1">

                                <!-- Brush mode -->
                                <Button v-for="mode in (['scatter', 'wind', 'swirl'] as const)" :key="mode" type="button" size="sm" :variant="state.brushMode === mode ? 'primary' : 'secondary'" :aria-pressed="state.brushMode === mode" @click="setBrushMode(mode)">
                                    {{ {scatter: 'Scatter', wind: 'Wind', swirl: 'Swirl'}[mode] }}
                                </Button>
                            </div>
                            <div class="grid grid-cols-2 gap-1">

                                <!-- Surface -->
                                <Button type="button" size="sm" :variant="state.brushDepth === 'surface' ? 'primary' : 'secondary'" :aria-pressed="state.brushDepth === 'surface'" @click="setBrushDepth('surface')">
                                    Surface
                                </Button>

                                <!-- All layers -->
                                <Button type="button" size="sm" :variant="state.brushDepth === 'all' ? 'primary' : 'secondary'" :aria-pressed="state.brushDepth === 'all'" @click="setBrushDepth('all')">
                                    All layers
                                </Button>
                            </div>
                            <div v-if="state.painting" class="grid grid-cols-4 gap-1">

                                <!-- Zoom -->
                                <Button v-for="zoom in [1, 2, 4]" :key="zoom" type="button" size="sm" :variant="zoom === state.painting.view.zoom ? 'primary' : 'secondary'" @click="setZoom(zoom)">
                                    {{ zoom === 1 ? 'Fit' : zoom + '×' }}
                                </Button>

                                <!-- Pan -->
                                <Button type="button" size="sm" :variant="pan ? 'primary' : 'secondary'" :aria-pressed="pan" @click="pan = !pan">
                                    Pan
                                </Button>
                            </div>
                            <p class="text-xs text-foreground-muted">Radius · {{ state.brushRadius }} px</p>

                            <!-- Brush radius -->
                            <Input
                                id="paint-brush-radius"
                                type="range"
                                :model-value="state.brushRadius"
                                :min="4"
                                :max="160"
                                :step="1"
                                aria-label="Brush radius in pixels"
                                @update:model-value="setBrushRadius" />
                        </div>
                    </CollapsibleContent>
                </Collapsible>

                <!-- Export -->
                <Collapsible :open="expanded.export" @update:open="setSectionOpen('export', $event)">
                    <CollapsibleTrigger class="w-full cursor-pointer text-left">

                        <!-- Export -->
                        <Caption>Export</Caption>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <div class="grid gap-2 pt-2">
                            <p class="text-xs text-foreground-muted">Full painting area · PNG or 24 fps WebM</p>
                            <div class="grid grid-cols-3 gap-1">

                                <!-- Frame PNG -->
                                <Button type="button" size="sm" variant="secondary" :disabled="!state?.painting || exportProgress !== null" @click="saveExport('frame')">
                                    Frame PNG
                                </Button>

                                <!-- Layer film -->
                                <Button type="button" size="sm" variant="secondary" :disabled="!state?.painting || exportProgress !== null" @click="saveExport('layer')">
                                    Layer film
                                </Button>

                                <!-- Full film -->
                                <Button type="button" size="sm" variant="secondary" :disabled="!state?.painting || exportProgress !== null" @click="saveExport('painting')">
                                    Full film
                                </Button>
                            </div>

                            <!-- Record live stage -->
                            <Button type="button" size="sm" variant="secondary" :disabled="!state?.painting || recording" @click="recordTake">
                                Record live stage
                            </Button>
                            <p v-if="takeError" role="alert" class="text-xs">{{ takeError }}</p>
                            <a v-if="takeResult" :href="takeResult.url" :download="takeResult.name" class="break-all text-xs underline">Download {{ takeResult.name }}</a>
                            <div v-if="exportProgress !== null" class="flex items-center justify-between gap-2">
                                <p role="status" class="text-xs">Exporting · {{ exportProgress }}%</p>

                                <!-- Cancel -->
                                <Button type="button" size="sm" variant="secondary" @click="cancelExport">
                                    Cancel
                                </Button>
                            </div>
                            <p v-if="exportError" role="alert" class="text-xs">{{ exportError }}</p>
                            <a v-if="exportResult" :href="exportResult.url" :download="exportResult.name" class="break-all text-xs underline">Download {{ exportResult.name }}</a>
                        </div>
                    </CollapsibleContent>
                </Collapsible>

                <!-- Resolution -->
                <Collapsible :open="expanded.resolution" @update:open="setSectionOpen('resolution', $event)">
                    <CollapsibleTrigger class="w-full cursor-pointer text-left">

                        <!-- Resolution -->
                        <Caption>Resolution</Caption>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <div class="grid grid-cols-3 gap-1 pt-2">

                            <!-- Resolution -->
                            <Button v-for="option in resolutions" :key="option.id" type="button" size="sm" :variant="state?.paintResolution === option.id ? 'primary' : 'secondary'" :aria-pressed="state?.paintResolution === option.id" @click="setResolution(option.id)">
                                {{ option.label }}
                            </Button>
                        </div>
                        <p v-if="state?.painting" class="pt-2 text-xs text-foreground-muted">{{ state.painting.width }} × {{ state.painting.height }} px</p>
                    </CollapsibleContent>
                </Collapsible>

                <!-- Reference -->
                <Collapsible :open="expanded.source" @update:open="setSectionOpen('source', $event)">
                    <CollapsibleTrigger class="w-full cursor-pointer text-left">

                        <!-- Reference -->
                        <Caption>Reference</Caption>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <div class="grid gap-2 pt-2">

                            <!-- Open image -->
                            <Input
                                id="paint-reference"
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                aria-label="Open a reference image"
                                @change="importReference" />
                            <p class="text-xs text-foreground-muted" role="status">{{ referenceName }} {{ preparation }}</p>
                            <div class="grid grid-cols-3 gap-1">

                                <!-- Original -->
                                <Button type="button" size="sm" :variant="!enhanced ? 'primary' : 'secondary'" :disabled="!hasReference" @click="setPreparation(false)">
                                    Original
                                </Button>

                                <!-- Enhance -->
                                <Button type="button" size="sm" :variant="enhanced ? 'primary' : 'secondary'" :disabled="!hasReference || loading" @click="setPreparation(true)">
                                    Enhance
                                </Button>

                                <!-- Fill gaps -->
                                <Button type="button" size="sm" variant="secondary" :disabled="!hasTransparency || loading" @click="setPreparation(true, true)">
                                    Fill gaps
                                </Button>
                            </div>
                            <label for="reference-mask" class="text-xs text-foreground-muted">Optional repair mask · white areas are filled</label>

                            <!-- Repair mask -->
                            <Input
                                id="reference-mask"
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                :disabled="!hasReference || loading"
                                @change="importMask" />
                            <p class="text-xs text-foreground-muted">Fill gaps uses transparency. A mask selects another area to repair.</p>
                            <div class="grid grid-cols-3 gap-1">

                                <!-- Cartographer -->
                                <Button type="button" size="sm" variant="secondary" @click="loadPathPainting(cartographer)">
                                    Cartographer
                                </Button>

                                <!-- 2B paths -->
                                <Button type="button" size="sm" variant="secondary" @click="loadPathPainting(silver)">
                                    2B paths
                                </Button>

                                <!-- 2B reference -->
                                <Button type="button" size="sm" variant="secondary" @click="loadPortrait">
                                    2B reference
                                </Button>

                                <!-- Wallpaper -->
                                <Button type="button" size="sm" variant="secondary" @click="loadWallpaper">
                                    Wallpaper
                                </Button>

                                <!-- Path study -->
                                <Button type="button" size="sm" variant="secondary" @click="loadPathPainting(tide)">
                                    Path study
                                </Button>

                                <!-- Objects -->
                                <Button type="button" size="sm" variant="secondary" @click="objectsOpen = true; studioOpen = false">
                                    Objects
                                </Button>
                            </div>
                        </div>
                    </CollapsibleContent>
                </Collapsible>

                <!-- Paint instructions -->
                <Collapsible :open="expanded.instructions" @update:open="setSectionOpen('instructions', $event)">
                    <CollapsibleTrigger class="w-full cursor-pointer text-left">

                        <!-- Paint instructions -->
                        <Caption>Paint instructions</Caption>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                        <div class="grid gap-2 pt-2">

                            <!-- Painting JSON -->
                            <Textarea v-model="draft" aria-label="Painting plan or single pass JSON" :maxlength="524288" :spellcheck="false" class="h-36 font-mono text-xs" />
                            <div class="grid grid-cols-3 gap-1">

                                <!-- Apply plan -->
                                <Button type="button" size="sm" variant="primary" :disabled="!draft.trim()" @click="applyInstructions(false)">
                                    Apply plan
                                </Button>

                                <!-- Append pass -->
                                <Button type="button" size="sm" variant="secondary" :disabled="!draft.trim() || !state?.painting" @click="applyInstructions(true)">
                                    Append pass
                                </Button>
                            </div>
                        </div>
                    </CollapsibleContent>
                </Collapsible>
            </DraggableCard>
        </div>
        <StoryDesk v-if="hasOpenedStory" :open="storyOpen" :resolution="state?.paintResolution ?? 'full-hd'" :available="Boolean(state?.painting && !loading)" :get-source="getStorySource" :report-error="reportError" @load="loadShot" @preview="syncStoryPreview" />
        <Playground v-if="objectsOpen && engine" :engine="engine" :characters="characters" :report-error="reportError" />
        <p v-if="error" class="studio-error" role="alert">{{ error }}</p>
    </div>
</template>
