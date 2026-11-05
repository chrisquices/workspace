<script setup lang="ts">
import {computed, onBeforeUnmount, onMounted, ref, shallowRef} from 'vue';
import {Button} from 'workspace-packages/ui/button';
import {Input} from 'workspace-packages/ui/input';
import {Label} from 'workspace-packages/ui/label';
import {createPoser} from '#poser/engine/index.ts';
import {getDiagnosticRig} from '#poser/engine/diagnostic.ts';
import mk1Url from '#poser/engine/mk1/MK1.glb?url';
import mk1Reference from '#poser/engine/mk1/MK1-reference.scene.json';
import VectorControl from '#poser/ui/VectorControl.vue';
import type {JointLimit, PoserEngine, PoserError, PoserState, Tool, Vector, View} from '#poser/engine/types.ts';

// region --- Editor State -----------------------------------------------------------------------------------------------------------------
const viewport = ref<HTMLDivElement | null>(null);
const state = shallowRef<PoserState | null>(null);
const error = ref('');
const notice = ref('');
const search = ref('');
const exporting = ref(false);
const loadingMK1 = ref(false);
const activePanel = ref<'joints' | 'properties'>('properties');
let engine: PoserEngine | null = null;
let unsubscribe: (() => void) | null = null;
let disposed = false;
const downloads = new Set<string>();
const selectedBone = computed(function () {
    return state.value?.bones.find(function (bone) {
        return bone.id === state.value?.selected;
    });
});
const selectedChain = computed(function () {
    return state.value?.chains.find(function (chain) {
        return chain.end === state.value?.selected;
    });
});
const bones = computed(function () {
    const query = search.value.toLowerCase();

    return state.value?.bones.filter(function (bone) {
        return bone.label.toLowerCase().includes(query);
    }) ?? [];
});
const ready = computed(function () {
    return state.value?.status === 'ready';
});
const tools: {id: Tool; label: string}[] = [
    {id: 'rotate', label: 'Rotate'}, {id: 'target', label: 'Target'}, {id: 'pole', label: 'Bend'}, {id: 'move', label: 'Move body'},
];
const views: {id: View; label: string}[] = [
    {id: 'front', label: 'Front'}, {id: 'back', label: 'Back'}, {id: 'left', label: 'Left'},
    {id: 'right', label: 'Right'}, {id: 'top', label: 'Top'}, {id: 'bottom', label: 'Bottom'}, {id: 'three-quarter', label: '3/4'},
];

// endregion

// region --- Lifecycle --------------------------------------------------------------------------------------------------------------------
function receiveState(value: PoserState): void {
    state.value = value;
}

function receiveError(value: PoserError): void {
    error.value = value.message;
    notice.value = '';
}

onMounted(function () {
    try {
        engine = createPoser({element: viewport.value!, config: {onError: receiveError}});
        unsubscribe = engine.subscribe(receiveState);
    } catch (problem) {
        error.value = problem instanceof Error ? problem.message : 'The 3D viewport could not start.';
    }
});

onBeforeUnmount(function () {
    disposed = true;
    unsubscribe?.();
    engine?.destroy();

    for (const url of downloads) URL.revokeObjectURL(url);
});

// endregion

// region --- Files ------------------------------------------------------------------------------------------------------------------------
function chooseFile(): void {
    document.getElementById('poser-file')?.click();
}

function dismissMessage(): void {
    error.value = '';
    notice.value = '';
}

async function openMK1(): Promise<void> {
    if (!engine || loadingMK1.value) return;

    loadingMK1.value = true;
    dismissMessage();

    try {
        const response = await fetch(mk1Url);

        if (!response.ok) {
            throw new Error('The MK1 model file could not be loaded.');
        }

        const blob = await response.blob();

        if (disposed) return;

        if (await engine.loadGLB(new File([blob], 'MK1.glb')) && !disposed) {
            engine.showSkeleton(false);
            engine.setView('front');
        }
    } catch (problem) {
        if (!disposed) {
            error.value = problem instanceof Error ? problem.message : 'The mannequin could not be opened.';
        }
    } finally {
        loadingMK1.value = false;
    }
}

async function openFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file || !engine) return;

    dismissMessage();

    try {
        if (/\.glb$/i.test(file.name)) {
            const loaded = await engine.loadGLB(file);

            if (loaded && !disposed) {
                notice.value = `${file.name} loaded. Select a joint to start posing.`;
            }

            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            throw new TypeError('Pose and rig JSON files must be smaller than 5 MB.');
        }

        const data = JSON.parse(await file.text());

        if (disposed) return;

        if (!ready.value) {
            throw new TypeError('Load the corresponding model before opening its scene, pose, or rig.');
        }

        let applied = false;

        if (data.format === 'poser-scene/1') applied = engine.applyDocument(data);
        else if (data.format === 'poser-pose/1') applied = engine.applyPose(data);
        else if (data.format === 'poser-rig/1') applied = engine.applyRig(data);
        else throw new TypeError('Choose a Poser scene, pose, rig JSON, or a rigged GLB model.');

        if (applied) notice.value = `${file.name} applied.`;
    } catch (problem) {
        error.value = problem instanceof Error ? problem.message : 'The file could not be opened.';
    }
}

function diagnostic(): void {
    dismissMessage();

    if (engine?.loadModel(getDiagnosticRig())) {
        notice.value = 'Diagnostic skeleton loaded. This is a control reference, not the mannequin.';
    }
}

function referencePose(): void {
    const current = engine?.getDocument();

    if (!current || current.model !== mk1Reference.model) {
        return;
    }

    const preset = mk1Reference.pose;
    const targets = current.pose.targets.map(function (target) {
        const match = preset.targets.find(function (authored) {
            return authored.id === target.id;
        });

        return {...(match ?? target), enabled: false};
    });
    engine?.applyDocument({...current, camera: mk1Reference.camera, pose: {
        ...current.pose, root: preset.root, bones: preset.bones, targets: targets,
    }});
}

function download(blob: Blob, name: string): void {
    if (disposed) return;

    const url = URL.createObjectURL(blob);
    downloads.add(url);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    window.setTimeout(function () {
        URL.revokeObjectURL(url);
        downloads.delete(url);
    }, 1000);
}

function save(kind: 'scene' | 'pose' | 'rig'): void {
    const data = kind === 'scene' ? engine?.getDocument() : kind === 'pose' ? engine?.getPose() : engine?.getRig();

    if (!data) return;

    const name = state.value?.model?.label.replace(/[^a-z0-9_-]/gi, '-') || 'poser';
    download(new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'}), `${name}.${kind}.json`);
    notice.value = `${kind === 'scene' ? 'Scene' : kind === 'pose' ? 'Pose' : 'Rig'} saved. Keep the original model file with it.`;
}

async function exportModel(): Promise<void> {
    if (!engine || exporting.value) return;

    exporting.value = true;
    const data = await engine.exportGLB();

    if (data) {
        download(new Blob([data], {type: 'model/gltf-binary'}), 'posed-model.glb');
    }

    exporting.value = false;
}

async function capture(): Promise<void> {
    const blob = await engine?.capture();

    if (blob) download(blob, 'poser.png');
}

// endregion

// region --- Controls ---------------------------------------------------------------------------------------------------------------------
function selectBone(id: string): void {
    engine?.selectBone(id);
    activePanel.value = 'properties';
}

function togglePanel(): void {
    activePanel.value = activePanel.value === 'joints' ? 'properties' : 'joints';
}

function setRotation(value: Vector): void {
    if (selectedBone.value) {
        engine?.setRotation(selectedBone.value.id, value);
    }
}

function setLimit(which: 'min' | 'max', value: Vector): void {
    const joint = selectedBone.value;

    if (!joint) return;

    const limits: JointLimit = structuredClone(joint.limit ?? {min: [-180, -180, -180], max: [180, 180, 180]});
    limits[which] = value;
    engine?.setLimit(joint.id, limits);
}

function setTarget(which: 'position' | 'pole', value: Vector): void {
    const chain = selectedChain.value;

    if (!chain) return;

    engine?.setTarget(chain.id, which === 'position' ? value : chain.position, which === 'pole' ? value : chain.pole);
}

function pinTarget(): void {
    if (selectedChain.value) {
        engine?.enableTarget(selectedChain.value.id, !selectedChain.value.enabled);
    }
}

function addTarget(): void {
    if (selectedBone.value) {
        engine?.addChain(selectedBone.value.id);
    }
}

function removeTarget(): void {
    if (selectedChain.value) {
        engine?.removeChain(selectedChain.value.id);
    }
}

function resetJoint(): void {
    if (selectedBone.value) {
        engine?.resetBone(selectedBone.value.id);
    }
}

function removeLimit(): void {
    if (selectedBone.value) {
        engine?.setLimit(selectedBone.value.id, null);
    }
}

function setMorph(id: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    engine?.setMorph(id, input.valueAsNumber);
}

function setFov(event: Event): void {
    engine?.setFov((event.target as HTMLInputElement).valueAsNumber);
}

function toggleProjection(): void {
    engine?.setProjection(state.value?.camera.projection === 'perspective' ? 'orthographic' : 'perspective');
}

function toggleSkeleton(): void {
    engine?.showSkeleton(!state.value?.skeleton);
}

function toggleGrid(): void {
    engine?.showGrid(!state.value?.grid);
}

// endregion
</script>

<template>
    <div class="flex h-dvh min-h-120 flex-col overflow-hidden bg-background font-sans text-foreground">

        <!-- Main toolbar -->
        <header class="flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
            <div class="flex items-center gap-4">
                <div class="text-lg font-semibold tracking-tight">poser<span class="text-foreground-muted">.</span></div>
                <div class="hidden border-l pl-4 text-xs text-foreground-muted sm:block">{{ state?.model?.label ?? 'Pose studio' }}</div>
            </div>
            <div class="flex flex-wrap items-center gap-2">

                <!-- Open model or scene -->
                <Button type="button" variant="primary" size="sm" :disabled="!engine || loadingMK1 || state?.status === 'loading'" @click="chooseFile">
                    {{ state?.status === 'loading' ? 'Loading…' : 'Open file' }}
                </Button>

                <!-- Save scene -->
                <Button type="button" variant="outline" size="sm" :disabled="!ready" @click="save('scene')">
                    Save scene
                </Button>

                <!-- Undo -->
                <Button type="button" variant="ghost" size="sm" :disabled="!ready || !state?.canUndo" @click="engine?.undo()">
                    Undo
                </Button>

                <!-- Redo -->
                <Button type="button" variant="ghost" size="sm" :disabled="!ready || !state?.canRedo" @click="engine?.redo()">
                    Redo
                </Button>
            </div>

            <!-- File picker -->
            <Input
                id="poser-file"
                type="file"
                accept=".glb,.json"
                class="hidden"
                @change="openFile" />
        </header>

        <!-- Notifications -->
        <div v-if="error || notice" :class="[
            'flex shrink-0 items-center justify-between gap-3 border-b px-5 py-2 text-xs',
            error ? 'bg-destructive/15 text-destructive-foreground' : 'bg-surface text-foreground-muted',
        ]">
            <span>{{ error || notice }}</span>

            <!-- Dismiss -->
            <Button type="button" variant="ghost" size="xs" @click="dismissMessage">
                Dismiss
            </Button>
        </div>

        <!-- Workspace -->
        <main class="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_18rem] lg:grid-cols-[13rem_minmax(0,1fr)_18rem]">

            <!-- Joint browser -->
            <aside :class="[
                'min-h-0 flex-col border-r bg-surface',
                activePanel === 'joints' ? 'order-2 flex lg:order-none' : 'hidden lg:flex',
            ]">
                <div class="space-y-3 border-b p-4">
                    <div class="flex items-center justify-between text-xs font-semibold">
                        <span>JOINTS</span>
                        <span class="font-mono text-foreground-muted">{{ state?.bones.length ?? 0 }}</span>
                    </div>
                    <Label for="joint-search" class="text-xs text-foreground-muted">Find a joint</Label>

                    <!-- Search joints -->
                    <Input
                        id="joint-search"
                        type="search"
                        v-model="search"
                        placeholder="Search…"
                        :disabled="!ready" />
                </div>
                <div class="min-h-0 flex-1 overflow-y-auto p-2">

                    <!-- Select joint -->
                    <Button v-for="bone in bones" :key="bone.id" type="button" :variant="bone.id === state?.selected ? 'secondary' : 'ghost'" size="sm" :disabled="!ready" class="w-full justify-start overflow-hidden" :style="{paddingLeft: `${12 + Math.min(bone.depth, 5) * 10}px`}" @click="selectBone(bone.id)">
                        <span class="truncate">{{ bone.label }}</span>
                    </Button>
                    <p v-if="!bones.length" class="p-3 text-xs leading-relaxed text-foreground-muted">Joints appear here when a rigged model is loaded.</p>
                </div>
                <div class="space-y-2 border-t p-4 text-xs text-foreground-muted">
                    <div>{{ state?.model?.meshes ?? 0 }} skinned surfaces</div>
                    <div>{{ (state?.model?.vertices ?? 0).toLocaleString() }} vertices</div>
                </div>
            </aside>

            <!-- 3D stage -->
            <section class="relative order-1 flex min-h-0 min-w-0 flex-col lg:order-none">

                <!-- Stage toolbar -->
                <div class="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                    <div class="flex flex-wrap gap-1">

                        <!-- Manipulation mode -->
                        <Button v-for="item in tools" :key="item.id" type="button" :variant="state?.tool === item.id ? 'secondary' : 'ghost'" size="sm" :disabled="!ready || ((item.id === 'target' || item.id === 'pole') && !selectedChain)" @click="engine?.setTool(item.id)">
                            {{ item.label }}
                        </Button>
                    </div>

                    <!-- Frame all -->
                    <Button type="button" variant="ghost" size="sm" @click="engine?.frame()">
                        Frame all
                    </Button>
                </div>
                <div class="relative min-h-0 flex-1">
                    <div ref="viewport" class="absolute inset-0"></div>

                    <!-- Empty stage -->
                    <div v-if="!state?.model && state?.status !== 'loading'" class="pointer-events-none absolute inset-0 flex items-center justify-center px-6">
                        <div class="pointer-events-auto flex max-w-sm flex-col items-center gap-5 rounded-xl border bg-background/95 p-8 text-center shadow-xl">
                            <h1 class="text-2xl font-medium tracking-tight">Choose a figure</h1>

                            <!-- Open MK1 mannequin -->
                            <Button type="button" variant="primary" size="default" :disabled="!engine" :loading="loadingMK1" @click="openMK1">
                                Open MK1 mannequin
                            </Button>

                            <!-- Open a model -->
                            <Button type="button" variant="outline" size="default" :disabled="!engine || loadingMK1" @click="chooseFile">
                                Open a model
                            </Button>

                            <!-- Try the diagnostic skeleton -->
                            <Button type="button" variant="ghost" size="sm" :disabled="!engine || loadingMK1" @click="diagnostic">
                                Try the diagnostic skeleton
                            </Button>
                        </div>
                    </div>

                    <!-- Loading indicator -->
                    <div v-if="state?.status === 'loading'" class="absolute inset-0 flex items-center justify-center bg-background/70 text-sm">Loading model…</div>

                    <!-- Camera view controls -->
                    <div class="absolute inset-x-3 top-3 flex flex-wrap justify-between gap-2">
                        <div class="flex flex-wrap gap-1 rounded-lg border bg-background/90 p-1">

                            <!-- Named view -->
                            <Button v-for="view in views" :key="view.id" type="button" variant="ghost" size="xs" @click="engine?.setView(view.id)">
                                {{ view.label }}
                            </Button>
                        </div>

                        <!-- Camera projection -->
                        <Button type="button" variant="outline" size="sm" class="bg-background/90" @click="toggleProjection">
                            {{ state?.camera.projection === 'orthographic' ? 'Orthographic' : 'Perspective' }}
                        </Button>
                    </div>
                    <div class="pointer-events-none absolute inset-x-4 bottom-4 flex justify-between gap-3 text-[10px] text-foreground-muted">
                        <span>Drag to orbit · Right drag to pan · Scroll to zoom</span>
                        <span class="hidden xl:inline">F focus · R rotate · G move · Esc cancel</span>
                    </div>
                </div>

                <!-- Viewport footer -->
                <footer class="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2">
                    <div class="flex gap-1">

                        <!-- Joints -->
                        <Button type="button" :variant="state?.skeleton ? 'secondary' : 'ghost'" size="xs" @click="toggleSkeleton">
                            Joints
                        </Button>

                        <!-- Grid -->
                        <Button type="button" :variant="state?.grid ? 'secondary' : 'ghost'" size="xs" @click="toggleGrid">
                            Grid
                        </Button>

                        <!-- Save image -->
                        <Button type="button" variant="ghost" size="xs" :disabled="!ready" @click="capture">
                            Save image
                        </Button>
                    </div>
                    <span class="text-[10px] text-foreground-muted">{{ state?.status === 'context-lost' ? 'Graphics context lost' : 'Y up · +Z front' }}</span>
                </footer>
            </section>

            <!-- Inspector -->
            <aside :class="[
                'order-2 min-h-0 flex-col border-l bg-surface',
                activePanel === 'properties' ? 'flex' : 'hidden lg:flex',
            ]">
                <div class="flex items-center justify-between border-b p-4">
                    <span class="text-xs font-semibold">INSPECTOR</span>

                    <!-- Joint list -->
                    <Button type="button" variant="ghost" size="xs" class="lg:hidden" @click="togglePanel">
                        Joint list
                    </Button>
                </div>
                <div class="min-h-0 flex-1 divide-y overflow-y-auto">

                    <!-- Selected joint -->
                    <section class="space-y-4 p-4">
                        <div class="space-y-1">
                            <h2 class="truncate text-sm font-medium">{{ selectedBone?.label ?? 'Select a joint' }}</h2>
                            <p class="text-xs leading-relaxed text-foreground-muted">{{ selectedBone ? 'Rotate with the rings or enter local angles.' : 'Click a joint in the viewport or choose it from the list.' }}</p>
                        </div>
                        <template v-if="selectedBone">
                            <VectorControl id="joint-rotation" label="Rotation · degrees from rest" :value="selectedBone.rotation" :step="1" :min="-180" :max="180" :disabled="!ready" @change="setRotation" @begin="engine?.beginEdit()" @end="engine?.endEdit()" />
                            <div class="flex gap-2">

                                <!-- Reset joint -->
                                <Button type="button" variant="outline" size="sm" :disabled="!ready" @click="resetJoint">
                                    Reset joint
                                </Button>

                                <!-- Focus -->
                                <Button type="button" variant="ghost" size="sm" @click="engine?.frame(true)">
                                    Focus
                                </Button>
                            </div>
                        </template>
                    </section>

                    <!-- IK controls -->
                    <section v-if="selectedBone" class="space-y-4 p-4">
                        <h2 class="text-xs font-semibold">LIMB TARGET</h2>
                        <template v-if="selectedChain">
                            <p class="text-xs leading-relaxed text-foreground-muted">The target stays in scene space. Move the bend handle to steer the elbow or knee.</p>
                            <VectorControl id="target-position" label="Target position" :value="selectedChain.position" :disabled="!ready" @change="setTarget('position', $event)" @begin="engine?.beginEdit()" @end="engine?.endEdit()" />
                            <VectorControl id="target-pole" label="Bend handle position" :value="selectedChain.pole" :disabled="!ready" @change="setTarget('pole', $event)" @begin="engine?.beginEdit()" @end="engine?.endEdit()" />
                            <div class="flex gap-2">

                                <!-- Pin limb target -->
                                <Button type="button" :variant="selectedChain.enabled ? 'primary' : 'outline'" size="sm" :disabled="!ready" @click="pinTarget">
                                    {{ selectedChain.enabled ? 'Pinned' : 'Pin target' }}
                                </Button>

                                <!-- Remove -->
                                <Button type="button" variant="ghost" size="sm" :disabled="!ready" @click="removeTarget">
                                    Remove
                                </Button>
                            </div>
                            <p v-if="selectedChain.enabled && selectedChain.error > 0.001" class="text-xs text-warning-foreground">Target residual: {{ selectedChain.error.toFixed(4) }} scene units. Check reach and joint limits.</p>
                        </template>
                        <template v-else>
                            <p class="text-xs leading-relaxed text-foreground-muted">Choose a hand or foot endpoint. Its two direct parent bones form the limb chain.</p>

                            <!-- Add target -->
                            <Button type="button" variant="outline" size="sm" :disabled="!ready" @click="addTarget">
                                Add target
                            </Button>
                        </template>
                    </section>

                    <!-- Rotation constraints -->
                    <details v-if="selectedBone" class="p-4">
                        <summary class="cursor-pointer text-xs font-semibold">Joint limits</summary>
                        <div class="space-y-4 pt-4">
                            <p class="text-xs leading-relaxed text-foreground-muted">Local XYZ angles relative to the rest pose. Limits apply to direct rotation and IK.</p>
                            <VectorControl id="limit-min" label="Minimum · degrees" :value="selectedBone.limit?.min ?? [-180, -180, -180]" :step="1" :min="-180" :max="180" :disabled="!ready" @change="setLimit('min', $event)" @begin="engine?.beginEdit()" @end="engine?.endEdit()" />
                            <VectorControl id="limit-max" label="Maximum · degrees" :value="selectedBone.limit?.max ?? [180, 180, 180]" :step="1" :min="-180" :max="180" :disabled="!ready" @change="setLimit('max', $event)" @begin="engine?.beginEdit()" @end="engine?.endEdit()" />

                            <!-- Remove limits -->
                            <Button type="button" variant="ghost" size="sm" :disabled="!selectedBone.limit || !ready" @click="removeLimit">
                                Remove limits
                            </Button>
                        </div>
                    </details>

                    <!-- Model placement -->
                    <section v-if="state?.model" class="space-y-4 p-4">
                        <h2 class="text-xs font-semibold">BODY PLACEMENT</h2>
                        <VectorControl id="root-position" label="Scene position" :value="state.root" :disabled="!ready" @change="engine?.setRootPosition($event)" @begin="engine?.beginEdit()" @end="engine?.endEdit()" />

                        <!-- Reference pose -->
                        <Button v-if="state.model.id === mk1Reference.model" type="button" variant="outline" size="sm" :disabled="!ready" @click="referencePose">
                            Reference pose
                        </Button>

                        <!-- Reset entire pose -->
                        <Button type="button" variant="outline" size="sm" :disabled="!ready" @click="engine?.resetPose()">
                            Reset entire pose
                        </Button>
                    </section>

                    <!-- Camera lens -->
                    <section class="space-y-3 p-4">
                        <h2 class="text-xs font-semibold">CAMERA</h2>
                        <Label for="camera-fov" class="text-xs text-foreground-muted">Field of view · degrees</Label>

                        <!-- Camera field of view -->
                        <Input
                            id="camera-fov"
                            type="number"
                            :model-value="state?.camera.fov ?? 40"
                            :min="10"
                            :max="100"
                            :step="1"
                            :disabled="state?.camera.projection === 'orthographic'"
                            @change="setFov" />
                    </section>

                    <!-- Morph controls -->
                    <details v-if="state?.morphs.length" class="p-4">
                        <summary class="cursor-pointer text-xs font-semibold">Shape controls</summary>
                        <div class="space-y-4 pt-4">
                            <div v-for="morph in state.morphs" :key="morph.id" class="space-y-2" @focusin="engine?.beginEdit()" @focusout="engine?.endEdit()">
                                <Label :for="morph.id" class="text-xs">{{ morph.label }}</Label>

                                <!-- Morph weight -->
                                <Input
                                    :id="morph.id"
                                    type="number"
                                    :model-value="Number(morph.value.toFixed(3))"
                                    :min="-100000"
                                    :max="100000"
                                    :step="0.05"
                                    :disabled="morph.driven || !ready"
                                    @change="setMorph(morph.id, $event)" />
                                <p v-if="morph.driven" class="text-xs text-foreground-muted">Driven by the joint pose.</p>
                            </div>
                        </div>
                    </details>

                    <!-- Save and export -->
                    <section class="space-y-3 p-4">
                        <h2 class="text-xs font-semibold">FILES</h2>
                        <div class="grid grid-cols-2 gap-2">

                            <!-- Save pose -->
                            <Button type="button" variant="outline" size="sm" :disabled="!ready" @click="save('pose')">
                                Save pose
                            </Button>

                            <!-- Save rig -->
                            <Button type="button" variant="outline" size="sm" :disabled="!ready" @click="save('rig')">
                                Save rig
                            </Button>

                            <!-- Export posed model -->
                            <Button type="button" variant="outline" size="sm" :disabled="!ready || exporting" class="col-span-2" @click="exportModel">
                                {{ exporting ? 'Exporting…' : 'Export posed GLB' }}
                            </Button>
                        </div>
                        <p class="text-xs leading-relaxed text-foreground-muted">Scene files save the pose, rig, and camera. Reopen the original GLB before restoring a scene.</p>
                        <p class="text-xs leading-relaxed text-foreground-muted">Models need a skeleton and skin weights. Use self-contained GLB files without compression.</p>
                    </section>
                </div>
            </aside>
        </main>
    </div>
</template>
