<script setup lang="ts">
import {MoveUpRight, Check, Circle, Combine, Diamond, Eraser, GripVertical, Group, Hand, LoaderCircle, Lock, LockOpen, MousePointer2, Pencil, Plus, Ruler, Slash, Square, StickyNote, Tag, Triangle, Type, Wrench} from '@lucide/vue';
import {http} from '@inertiajs/vue3';
import {AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle} from 'workspace-packages/ui/alert-dialog';
import {Button} from 'workspace-packages/ui/button';
import {Card, CardContent, CardHeader, CardTitle} from 'workspace-packages/ui/card';
import {ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger, ContextMenuTrigger} from 'workspace-packages/ui/context-menu';
import {Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from 'workspace-packages/ui/dialog';
import {Input} from 'workspace-packages/ui/input';
import {Kbd} from 'workspace-packages/ui/kbd';
import {Label} from 'workspace-packages/ui/label';
import {Separator} from 'workspace-packages/ui/separator';
import {Textarea} from 'workspace-packages/ui/textarea';
import {Tooltip, TooltipContent, TooltipTrigger} from 'workspace-packages/ui/tooltip';
import {createCanvas} from 'workspace-packages/ui-engines/canvas';
import {createDraggable} from 'workspace-packages/ui-engines/draggable';
import type {CanvasEngine, CanvasState, CanvasTool} from 'workspace-packages/ui-engines/canvas';
import type {CanvasCamera, CanvasMeasurementConfig, CanvasSerializedDocument} from 'workspace-packages/ui-engines/canvas';
import type {DraggableEngine} from 'workspace-packages/ui-engines/draggable';
import type {Component} from 'vue';
import {computed, onBeforeUnmount, onMounted, ref, shallowRef} from 'vue';
import {toast} from 'vue-sonner';
import {store, update} from '@/routes/zones';
import {index as overworldIndex} from '@/routes/overworld';
import {show as showZoneShape, update as updateZoneShape} from '@/routes/zone-shapes';

// region --- Zone Saving ------------------------------------------------------------------------------------------------------------------
type ZoneSettings = {gridSize: number; measurement: CanvasMeasurementConfig; camera?: CanvasCamera; labelsEnabled?: boolean; groupLabelsEnabled?: boolean};
type Zone = {uid: string; name: string; document: CanvasSerializedDocument; settings: ZoneSettings};

// endregion

const props = defineProps<{zones: Zone[]; selectedZone: Zone | null; canManageZones: boolean}>();

// region --- Zone Saving ------------------------------------------------------------------------------------------------------------------
const activeZone = props.selectedZone;
const zones = shallowRef([...props.zones]);
const hasZone = computed(function () {
  return !!activeZone && zones.value.length > 0;
});
const creatingZone = ref(false);
const zoneUid = ref(activeZone?.uid ?? '');
const syncStatus = ref<'synced' | 'saving' | 'error'>('synced');
const zoneSettings: ZoneSettings = activeZone?.settings ?? {gridSize: 15, measurement: {system: 'metric', baseUnit: 'm', unitsPerGridSpace: 0.25, display: 'auto', labels: true}};
const initialCamera: CanvasCamera = zoneSettings.camera ?? {x: 0, y: 0, zoom: 1};
const initialSettings = {...zoneSettings, camera: initialCamera, labelsEnabled: zoneSettings.labelsEnabled ?? true, groupLabelsEnabled: zoneSettings.groupLabelsEnabled ?? true, measurement: {...zoneSettings.measurement, labels: zoneSettings.measurement.labels ?? true}};
let lastSavedSnapshot = JSON.stringify({document: activeZone?.document ?? {version: 1, background: 'transparent', shapes: []}, settings: initialSettings});
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let saveInProgress = false;

async function createZone(): Promise<void> {
  if (!props.canManageZones || creatingZone.value) return;

  creatingZone.value = true;
  const uid = crypto.randomUUID();
  const name = 'Zone';
  const document: CanvasSerializedDocument = {version: 1, background: 'transparent', shapes: [], groups: []};
  const settings: ZoneSettings = {gridSize: 15, measurement: {system: 'metric', baseUnit: 'm', unitsPerGridSpace: 0.25, display: 'auto', labels: true}};

  try {
    const response = await http.getClient().request({
      method: 'post',
      url: store.url(),
      headers: {Accept: 'application/json', 'Content-Type': 'application/json'},
      data: JSON.stringify({uid: uid, name: name, document: document, settings: settings}),
    });

    if (response.status < 200 || response.status >= 300) {
      throw new Error('Zone creation failed');
    }

    zones.value = [...zones.value, {uid: uid, name: name, document: document, settings: settings}];
    await selectZone(uid);
  } catch {
    toast.error('Could not create zone.');
  } finally {
    creatingZone.value = false;
  }
}

function keepNewZonePromptOpen(): void {}

async function selectZone(uid: string): Promise<void> {
  if (saveInProgress) {
    toast.error('Wait for the current zone to finish saving.');

    return;
  }

  clearTimeout(saveTimer);

  if (props.canManageZones && activeZone && canvasEngine.value && getSaveSnapshot(canvasEngine.value) !== lastSavedSnapshot) {
    await saveZone();

    if (getSaveSnapshot(canvasEngine.value) !== lastSavedSnapshot) {
      toast.error('Save the current zone before switching.');

      return;
    }
  }

  window.location.assign(overworldIndex.url({query: {zone: uid}}));
}

function warnUnsavedChanges(event: BeforeUnloadEvent) {
  if (props.canManageZones && activeZone && canvasEngine.value && getSaveSnapshot(canvasEngine.value) !== lastSavedSnapshot) {
    event.preventDefault();
  }
}

function getSaveSnapshot(engine: CanvasEngine): string {
  return JSON.stringify({document: engine.getSerializedDocument(), settings: getZoneSettings(engine)});
}

function getZoneSettings(engine: CanvasEngine): ZoneSettings {
  return {...zoneSettings, camera: engine.getState().camera, labelsEnabled: engine.config.labelsEnabled, groupLabelsEnabled: engine.config.groupLabelsEnabled, measurement: {...zoneSettings.measurement, labels: engine.config.measurement?.labels ?? true}};
}

function scheduleSave() {
  if (!props.canManageZones || !activeZone || !canvasEngine.value) {
    return;
  }

  clearTimeout(saveTimer);

  if (!saveInProgress && getSaveSnapshot(canvasEngine.value) === lastSavedSnapshot) {
    syncStatus.value = 'synced';

    return;
  }

  syncStatus.value = 'saving';
  saveTimer = setTimeout(function () {
 void saveZone(); 
}, 500);
}

async function saveZone() {
  if (!props.canManageZones || !activeZone || !canvasEngine.value || saveInProgress) {
    return;
  }

  const document = canvasEngine.value.getSerializedDocument();
  const settings = getZoneSettings(canvasEngine.value);
  const snapshot = JSON.stringify({document: document, settings: settings});

  if (snapshot === lastSavedSnapshot) {
    syncStatus.value = 'synced';

    return;
  }

  saveInProgress = true;
  syncStatus.value = 'saving';

  try {
    const response = await http.getClient().request({
      method: 'put',
      url: update.url(zoneUid.value),
      headers: {Accept: 'application/json', 'Content-Type': 'application/json'},
      data: JSON.stringify({uid: zoneUid.value, name: activeZone?.name ?? 'Zone', document: document, settings: settings}),
    });

    if (response.status < 200 || response.status >= 300) {
      throw new Error('Zone save failed');
    }

    lastSavedSnapshot = snapshot;

    if (canvasEngine.value && getSaveSnapshot(canvasEngine.value) !== snapshot) {
      scheduleSave();
    } else {
      syncStatus.value = 'synced';
    }
  } catch {
    syncStatus.value = 'error';
  } finally {
    saveInProgress = false;
  }
}

// endregion

// region --- Canvas -----------------------------------------------------------------------------------------------------------------------
const canvasElement = ref<HTMLCanvasElement | null>(null);
const canvasEngine = shallowRef<CanvasEngine | null>(null);
const canvasState = shallowRef<CanvasState | null>(null);
const contextShapeId = ref<string | null>(null);
const labelDialogOpen = ref(false);
const labelShapeId = ref<string | null>(null);
const shapeLabel = ref('');
const groupDialogOpen = ref(false);
const groupLabel = ref('');
const groupShapeIds = ref<string[]>([]);
const canGroupSelection = computed(function () {
  const state = canvasState.value;

  return !!state?.selectedIds.length && !state.shapes.some(function (shape) {
    return state.selectedIds.includes(shape.id) && shape.locked;
  });
});
const contextShape = computed(function () {
  return (
      canvasState.value?.shapes.find(function (shape) {
        return shape.id === contextShapeId.value;
      }) ?? null
  );
});

const toolGroups: {label: string; shortcut?: string; icon: Component; tool: CanvasTool}[][] = [
  [
    {label: 'Select', shortcut: 'V', icon: MousePointer2, tool: 'select'},
    {label: 'Hand', shortcut: 'H', icon: Hand, tool: 'hand'},
    {label: 'Eraser', shortcut: 'E', icon: Eraser, tool: 'eraser'},
  ],
  [
    {label: 'Draw', shortcut: 'B', icon: Pencil, tool: 'draw'},
    {label: 'Line', shortcut: 'L', icon: Slash, tool: 'line'},
    {label: 'Arrow', shortcut: 'A', icon: MoveUpRight, tool: 'arrow'},
  ],
  [
    {label: 'Rectangle', shortcut: 'R', icon: Square, tool: 'rectangle'},
    {label: 'Ellipse', shortcut: 'O', icon: Circle, tool: 'ellipse'},
    {label: 'Diamond', shortcut: 'D', icon: Diamond, tool: 'diamond'},
    {label: 'Triangle', icon: Triangle, tool: 'triangle'},
  ],
  [
    {label: 'Text', shortcut: 'T', icon: Type, tool: 'text'},
    {label: 'Note', shortcut: 'N', icon: StickyNote, tool: 'note'},
  ],
];

function selectTool(tool: CanvasTool) {
  if (!canvasEngine.value) return;

  if (canvasState.value?.vertexEditingId) {
    canvasEngine.value.applyVertexChanges();
  }

  canvasEngine.value.config.tool = tool;
  canvasElement.value?.focus();
}

function selectContextShape(event: MouseEvent) {
  if (!props.canManageZones) {
    event.preventDefault();

    return;
  }

  const engine = canvasEngine.value;

  if (!engine) {
    event.preventDefault();

    return;
  }

  const point = engine.getCanvasPointFromClient(event.clientX, event.clientY);
  const id = engine.getShapeAtPoint(point.x, point.y);

  if (!id) {
    contextShapeId.value = null;
    event.preventDefault();

    return;
  }

  if (!engine.getState().selectedIds.includes(id)) {
    engine.setSelection([id]);
  }

  if (!engine.getState().selectedIds.includes(id)) {
    contextShapeId.value = null;
    event.preventDefault();

    return;
  }

  contextShapeId.value = id;
}

function toggleContextLock() {
  if (contextShape.value) {
    canvasEngine.value?.setShape(contextShape.value.id, {
      locked: !contextShape.value.locked,
    });
  }
}

function duplicateContextShape() {
  if (contextShape.value && !contextShape.value.locked) {
    canvasEngine.value?.addSelectionCopies();
  }
}

function mergeSelectedShapes() {
  const engine = canvasEngine.value;
  if (!engine || !props.canManageZones) return;
  const mergedId = engine.applyShapeMerge(engine.getState().selectedIds);

  if (mergedId) {
    contextShapeId.value = mergedId;
    canvasElement.value?.focus();
  }
}

function editContextLabel() {
  if (!contextShape.value || contextShape.value.locked) {
    return;
  }

  labelShapeId.value = contextShape.value.id;
  shapeLabel.value = contextShape.value.label;
  labelDialogOpen.value = true;
}

function saveShapeLabel() {
  if (!labelShapeId.value || !canvasEngine.value) return;
  const shape = canvasEngine.value.getShape(labelShapeId.value);
  if (!shape || shape.locked) return;
  const label = shapeLabel.value.trim();

  if (!label) {
    toast.error('Label is required.');

    return;
  }

  if (label === shape.label || canvasEngine.value.setShape(shape.id, {label: label})) {
    labelDialogOpen.value = false;
  }
}

function openGroupDialog() {
  if (!props.canManageZones || !canGroupSelection.value) {
    return;
  }

  groupShapeIds.value = canvasEngine.value?.getState().selectedIds ?? [];
  groupLabel.value = '';
  groupDialogOpen.value = true;
}

function saveGroup() {
  const engine = canvasEngine.value;
  const label = groupLabel.value.trim();
  if (!engine || !props.canManageZones) return;

  if (!label) {
    toast.error('Group name is required.');

    return;
  }

  if (label.length > engine.config.maxTextLength) {
    toast.error('Group name is too long.');

    return;
  }

  if (groupShapeIds.value.length && engine.createGroup(label, groupShapeIds.value)) {
    groupDialogOpen.value = false;
  } else {
    toast.error('The selected shapes could not be grouped.');
  }
}

function addSelectionToGroup(id: string) {
  const engine = canvasEngine.value;

  if (!engine || !props.canManageZones || !canGroupSelection.value) {
    return;
  }

  const state = engine.getState();
  const group = state.groups.find(function (group) {
return group.id === id;
});

  if (group && state.selectedIds.every(function (shapeId) {
return group.shapeIds.includes(shapeId);
})) {
    return;
  }

  if (!engine.addShapesToGroup(id, state.selectedIds)) {
    toast.error('The selected shapes could not be added to this group.');
  }
}

onMounted(function () {
  if (!canvasElement.value) return;

  window.addEventListener('beforeunload', warnUnsavedChanges);
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();

  canvasEngine.value = createCanvas({
    element: canvasElement.value,
    config: {
      document: activeZone?.document ?? {
        version: 1,
        background: 'transparent',
        shapes: [],
      },
      camera: {
        x: initialCamera.x,
        y: initialCamera.y,
        zoom: initialCamera.zoom,
      },
      tool: 'select',
      readOnly: !props.canManageZones || !hasZone.value,
      overlapEnabled: false,
      labelsEnabled: zoneSettings.labelsEnabled ?? true,
      groupLabelsEnabled: zoneSettings.groupLabelsEnabled ?? true,
      style: {
        stroke: accent,
        fill: `color-mix(in srgb, ${accent} 10%, transparent)`,
        strokeWidth: 2,
        dash: 'solid',
        fontFamily: 'sans-serif',
        fontSize: 20,
        fontWeight: 'normal',
        textAlign: 'left',
        lineHeight: 1.25,
      },
      shapeStates: {
        hoverFill: `color-mix(in srgb, ${accent} 25%, transparent)`,
        selectedFill: `color-mix(in srgb, ${accent} 25%, transparent)`,
        selectedPulse: true,
      },
      overlays: {
        color: getComputedStyle(document.documentElement).getPropertyValue('--foreground-subtle').trim(),
        handleFill: getComputedStyle(document.documentElement).getPropertyValue('--foreground').trim(),
        marqueeFill: `color-mix(in srgb, ${getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()} 10%, transparent)`,
        snapGuide: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
      },
      backgroundColor: 'transparent',
      minZoom: 0.1,
      maxZoom: 5,
      zoomStep: 1.25,
      wheelMode: 'zoom',
      wheelZoomEnabled: true,
      dragPanEnabled: true,
      pinchZoomEnabled: true,
      keyboardShortcutsEnabled: true,
      gridEnabled: true,
      gridSize: zoneSettings.gridSize,
      gridColor: getComputedStyle(document.documentElement).getPropertyValue('--foreground-subtle').trim(),
      measurement: {
        system: zoneSettings.measurement.system,
        baseUnit: zoneSettings.measurement.baseUnit,
        unitsPerGridSpace: zoneSettings.measurement.unitsPerGridSpace,
        display: zoneSettings.measurement.display,
        labels: zoneSettings.measurement.labels,
        connectorColor: getComputedStyle(document.documentElement).getPropertyValue('--foreground-subtle').trim(),
      },
      snappingEnabled: true,
      snapDistance: 6,
      historyLimit: 100,
      maxShapes: 10000,
      maxPointsPerShape: 100000,
      maxTextLength: 100000,
      pixelRatio: Math.max(0.1, Math.min(8, canvasElement.value.ownerDocument.defaultView?.devicePixelRatio || 1)),
      shapeDefinitions: [],
      onShapeDoubleClick(id) {
        void openShapeDetails(id);
      },
      onChange(next) {
        canvasState.value = next;
        scheduleSave();
      },
      onError(failure) {
        toast.error(failure.message);
      },
    },
  });

  canvasState.value = canvasEngine.value.getState();
});

onBeforeUnmount(function () {
  window.removeEventListener('beforeunload', warnUnsavedChanges);
  clearTimeout(saveTimer);
  canvasEngine.value?.destroy();
  canvasEngine.value = null;
});

// endregion
// region --- Draggable Card ---------------------------------------------------------------------------------------------------------------
const draggableCardElement = ref<HTMLElement | null>(null);
const draggableCardTransform = ref('translate(0px, 0px)');
const showEditorTools = ref(hasZone.value);
let draggableCard: DraggableEngine | null = null;

function toggleEditorTools(): void {
  showEditorTools.value = !showEditorTools.value;
}

onMounted(function () {
  if (!draggableCardElement.value) return;

  draggableCard = createDraggable({
    element: draggableCardElement.value,
    config: {
      handle: '[data-drag-handle]',
      bounds: 'parent',
      onChange(state) {
        draggableCardTransform.value = state.transform;
      },
    },
  });
});

onBeforeUnmount(function () {
  draggableCard?.destroy();
  draggableCard = null;
});

// endregion
// region --- Measurements -----------------------------------------------------------------------------------------------------------------
const showMeasurements = ref(hasZone.value && (zoneSettings.measurement.labels ?? true));
const showLabels = ref(hasZone.value && (zoneSettings.labelsEnabled ?? true));
const showGroupLabels = ref(hasZone.value && (zoneSettings.groupLabelsEnabled ?? true));
const isLocked = ref(false);
const showCard = ref(false);
const selectedShapeUid = ref<string | null>(null);
const shapeDescription = ref('');
const shapeDetailsLoading = ref(false);
const shapeDetailsSaving = ref(false);
const selectedShapeName = computed(function () {
  return selectedShapeUid.value ? canvasEngine.value?.getShape(selectedShapeUid.value)?.label ?? 'Shape' : 'Shape';
});

async function openShapeDetails(id: string): Promise<void> {
  if (showCard.value && selectedShapeUid.value === id) {
    showCard.value = false;

    return;
  }

  selectedShapeUid.value = id;
  shapeDescription.value = '';
  showCard.value = true;
  shapeDetailsLoading.value = true;

  try {
    const response = await http.getClient().request({method: 'get', url: showZoneShape.url({zoneUid: zoneUid.value, shapeUid: id}), headers: {Accept: 'application/json'}});

    if (response.status < 200 || response.status >= 300) {
      throw new Error('Unable to load shape details');
    }

    const data: {description: string | null} = JSON.parse(response.data);

    if (selectedShapeUid.value === id) {
      shapeDescription.value = data.description ?? '';
    }
  } catch {
    toast.error('Could not load shape details.');
    if (selectedShapeUid.value === id) showCard.value = false;
  } finally {
    if (selectedShapeUid.value === id) {
      shapeDetailsLoading.value = false;
    }
  }
}

async function saveShapeDetails(): Promise<void> {
  if (!selectedShapeUid.value || shapeDetailsSaving.value) {
    return;
  }

  shapeDetailsSaving.value = true;

  try {
    const response = await http.getClient().request({method: 'put', url: updateZoneShape.url({zoneUid: zoneUid.value, shapeUid: selectedShapeUid.value}), headers: {Accept: 'application/json', 'Content-Type': 'application/json'}, data: JSON.stringify({description: shapeDescription.value})});

    if (response.status < 200 || response.status >= 300) {
      throw new Error('Unable to save shape details');
    }

    toast.success('Description saved.');
  } catch {
    toast.error('Could not save shape details.');
  } finally {
    shapeDetailsSaving.value = false;
  }
}

function toggleMeasurements(): void {
  if (!canvasEngine.value?.config.measurement) return;

  showMeasurements.value = !showMeasurements.value;
  canvasEngine.value.config.measurement.labels = showMeasurements.value;
  scheduleSave();
}

function toggleLabels(): void {
  if (!canvasEngine.value) return;

  showLabels.value = !showLabels.value;
  canvasEngine.value.config.labelsEnabled = showLabels.value;
  scheduleSave();
}

function toggleGroupLabels(): void {
  if (!canvasEngine.value) return;

  showGroupLabels.value = !showGroupLabels.value;
  canvasEngine.value.config.groupLabelsEnabled = showGroupLabels.value;
  scheduleSave();
}

function toggleLock(): void {
  isLocked.value = !isLocked.value;
}

function toggleCard(): void {
  showCard.value = !showCard.value;
}

function animateShapeCard(element: Element, done: () => void, opening: boolean): void {
  const engine = canvasEngine.value;
  const canvas = canvasElement.value;
  const bounds = selectedShapeUid.value ? engine?.getShapeBounds(selectedShapeUid.value) : null;

  if (!engine || !canvas || !bounds || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    done();

    return;
  }

  const center = engine.getViewportPointFromCanvas(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  const canvasRect = canvas.getBoundingClientRect();
  const cardRect = element.getBoundingClientRect();
  const x = canvasRect.left + center.x - cardRect.left;
  const y = canvasRect.top + center.y - cardRect.top;
  const small = {opacity: 0, transform: `translate(${x}px, ${y}px) scale(0.04)`, transformOrigin: 'top left'};
  const full = {opacity: 1, transform: 'translate(0, 0) scale(1)', transformOrigin: 'top left'};
  const animation = element.animate(opening ? [small, full] : [full, small], {duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)'});
  animation.onfinish = done;
  animation.oncancel = done;
}

function animateShapeCardEnter(element: Element, done: () => void): void {
  animateShapeCard(element, done, true);
}

function animateShapeCardLeave(element: Element, done: () => void): void {
  animateShapeCard(element, done, false);
}

// endregion
</script>

<template>
  <div class="flex min-h-0 min-w-0 flex-1 flex-col">
  <div class="flex min-h-0 w-full flex-1 justify-end">

    <div class="relative min-w-0 flex-1" @contextmenu.capture="selectContextShape">

      <div v-show="hasZone && showEditorTools" ref="draggableCardElement" class="absolute top-4 left-4 z-10" :style="{transform: draggableCardTransform}">

        <!-- Editor Tools -->
        <Card class="gap-2 py-3">
          <CardHeader data-drag-handle class="cursor-grab touch-none px-3 active:cursor-grabbing">
            <CardTitle class="flex items-center gap-2 text-sm"><GripVertical class="size-4"/> Editor Tools</CardTitle>
          </CardHeader>

          <CardContent class="gap-1 px-3">
            <template v-for="(group, index) in toolGroups" :key="index">

              <!-- Separator -->
              <Separator v-if="index > 0"/>

              <div class="flex gap-1">

              <!-- Tool -->
              <Tooltip v-for="tool in group" :key="tool.tool">
                <TooltipTrigger as-child>

                  <!-- Tool -->
                  <Button type="button" size="icon" :variant="canvasState?.tool === tool.tool && !canvasState?.vertexEditingId ? 'primary' : 'ghost'" @click="selectTool(tool.tool)">
                    <component :is="tool.icon"/>
                    <span class="sr-only">{{ tool.label }}</span>
                  </Button>
                </TooltipTrigger>

                <!-- Tool name and shortcut -->
                <TooltipContent side="right" align="center">
                  <Kbd v-if="tool.shortcut" class="bg-secondary! text-secondary-foreground!">{{ tool.shortcut }}</Kbd> {{ tool.label }}
                </TooltipContent>
              </Tooltip>
              </div>
            </template>
          </CardContent>
        </Card>
      </div>

      <Transition :css="false" @enter="animateShapeCardEnter" @leave="animateShapeCardLeave">

        <!-- Shape details -->
        <Card v-if="hasZone && showCard" class="absolute top-8 right-8 bottom-8 z-20 w-full max-w-4xl">
          <CardHeader>
            <CardTitle>{{ selectedShapeName }}</CardTitle>
          </CardHeader>

          <CardContent>

            <!-- Close -->
            <Button type="button" size="sm" variant="ghost" @click="toggleCard">
              Close
            </Button>

            <Label for="shape-description">Description</Label>

            <!-- Description -->
            <Textarea id="shape-description" v-model="shapeDescription" :disabled="shapeDetailsLoading || !canManageZones"/>

            <!-- Save -->
            <Button type="button" size="sm" variant="primary" :disabled="shapeDetailsLoading || shapeDetailsSaving || !canManageZones" @click="saveShapeDetails">
              Save
            </Button>
          </CardContent>
        </Card>
      </Transition>

      <div v-if="canManageZones" class="absolute bottom-3 right-3 z-10 flex items-center gap-1 text-xs text-foreground-muted">
        <LoaderCircle v-if="syncStatus === 'saving'" class="size-3 animate-spin" />
        <Check v-else-if="syncStatus === 'synced'" class="size-3" />
        <span v-if="syncStatus === 'saving'">Saving</span>
        <span v-else-if="syncStatus === 'synced'">Synced</span>

        <!-- Save -->
        <Button v-else-if="syncStatus === 'error'" type="button" size="sm" variant="outline" @click="saveZone">
          Save
        </Button>
      </div>

      <!-- Shape actions -->
      <ContextMenu>
        <ContextMenuTrigger as-child>
          <canvas ref="canvasElement" class="absolute inset-0 block size-full touch-none outline-none"> Your browser needs Canvas 2D support.</canvas>
        </ContextMenuTrigger>

        <ContextMenuContent v-if="contextShape">

          <!-- Edit label -->
          <ContextMenuItem :disabled="contextShape.locked" @select="editContextLabel">
            <Pencil/>
            Edit Label
          </ContextMenuItem>

          <!-- Lock -->
          <ContextMenuItem @select="toggleContextLock">
            <LockOpen v-if="contextShape.locked"/>
            <Lock v-else/>
            {{ contextShape.locked ? 'Unlock' : 'Lock' }}
          </ContextMenuItem>

          <!-- Merge shapes -->
          <ContextMenuItem v-if="(canvasState?.selectedIds.length ?? 0) > 1" :disabled="!canGroupSelection" @select="mergeSelectedShapes">
            <Combine/>
            Merge shapes
          </ContextMenuItem>

          <!-- Group -->
          <ContextMenuSub>
            <ContextMenuSubTrigger :disabled="!canGroupSelection">
              <Group />
              Group
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>

              <!-- New Group -->
              <ContextMenuItem @select="openGroupDialog">
                New Group
              </ContextMenuItem>

              <!-- Separator -->
              <ContextMenuSeparator v-if="canvasState?.groups.length"/>

              <!-- Add selection to group -->
              <ContextMenuItem v-for="group in canvasState?.groups ?? []" :key="group.id" @select="addSelectionToGroup(group.id)">
                {{ group.label }}
              </ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>

        </ContextMenuContent>
      </ContextMenu>
    </div>

  </div>

    <div class="fixed left-sidebar-width-compact right-0 bottom-0 z-40 flex items-end gap-4 p-4">

      <div class="flex flex-col gap-2">

        <!-- New Zone -->
        <Button type="button" size="sm" variant="secondary" :disabled="!hasZone || !canManageZones || creatingZone" @click="createZone">
          <Plus/>
          New Zone
        </Button>

        <!-- Zone -->
        <Button v-for="zone in zones" :key="zone.uid" type="button" size="sm" :variant="zone.uid === zoneUid ? 'primary' : 'secondary'" class="w-32" @click="selectZone(zone.uid)">
          {{ zone.name }}
        </Button>
      </div>

      <!-- Separator -->
      <Separator orientation="vertical" class="h-control-height-sm! bg-secondary"/>

      <!-- Editor Tools -->
      <Button type="button" size="sm" variant="secondary" :disabled="!hasZone" :class="[{'brightness-50': !hasZone || !showEditorTools}]" @click="toggleEditorTools">
        <Wrench/>
        Editor Tools
      </Button>

      <!-- Lock Map -->
      <Button type="button" size="sm" :variant="isLocked ? 'secondary' : 'secondary'" :disabled="!hasZone" :class="[{'brightness-50': !hasZone || !isLocked}]" @click="toggleLock">
        <Lock/>
        Lock Map
      </Button>

      <!-- Separator -->
      <Separator orientation="vertical" class="h-control-height-sm! bg-secondary"/>

      <!-- Labels -->
      <Button type="button" size="sm" :variant="showLabels ? 'secondary' : 'secondary'" :disabled="!hasZone" :class="[{'brightness-50': !hasZone || !showLabels}]" @click="toggleLabels">
        <Tag/>
        Labels
      </Button>

      <!-- Group Labels -->
      <Button type="button" size="sm" :variant="showGroupLabels ? 'secondary' : 'secondary'" :disabled="!hasZone" :class="[{'brightness-50': !hasZone || !showGroupLabels}]" @click="toggleGroupLabels">
        <Group/>
        Group Labels
      </Button>

      <!-- Measurements -->
      <Button type="button" size="sm" :variant="showMeasurements ? 'secondary' : 'secondary'" :disabled="!hasZone" :class="[{'brightness-50': !hasZone || !showMeasurements}]" @click="toggleMeasurements">
        <Ruler/>
        Measurements
      </Button>

    </div>
  </div>

  <!-- Edit Label -->
  <Dialog
    :open="labelDialogOpen"
    :dismissible="true"
    :processing="false"
    @update:open="labelDialogOpen = $event">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Edit Label</DialogTitle>
        <DialogDescription>Enter a name for this shape.</DialogDescription>
      </DialogHeader>

      <div>
        <form id="shape-label-form" @submit.prevent="saveShapeLabel">

          <!-- Shape Label -->
          <Input
            id="shape-label"
            type="text"
            v-model="shapeLabel"
            placeholder="Class A-2"
            required
            autofocus />
        </form>
      </div>

      <DialogFooter>

        <!-- Cancel -->
        <DialogClose as-child>

          <!-- Cancel -->
          <Button type="button" size="default" variant="outline">
            Cancel
          </Button>
        </DialogClose>

        <!-- Save -->
        <Button type="submit" size="default" variant="primary" form="shape-label-form">
          Save
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

  <!-- New Group -->
  <Dialog
    :open="groupDialogOpen"
    :dismissible="true"
    :processing="false"
    @update:open="groupDialogOpen = $event">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>New Group</DialogTitle>
        <DialogDescription>Enter a name for the selected shapes.</DialogDescription>
      </DialogHeader>

      <div>
        <form id="canvas-group-form" @submit.prevent="saveGroup">

          <!-- Group name -->
          <Input
            id="canvas-group-name"
            type="text"
            v-model="groupLabel"
            placeholder="Group name"
            required
            :maxlength="canvasEngine?.config.maxTextLength"
            autofocus />
        </form>
      </div>

      <DialogFooter>

        <!-- Cancel -->
        <DialogClose as-child>
          <Button type="button" size="default" variant="outline">
            Cancel
          </Button>
        </DialogClose>

        <!-- Create Group -->
        <Button type="submit" size="default" variant="primary" form="canvas-group-form">
          Create Group
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

  <!-- Create your first zone -->
  <AlertDialog
    :open="!activeZone && zones.length === 0"
    :dismissible="false"
    :processing="creatingZone"
    @update:open="keepNewZonePromptOpen">
    <AlertDialogContent :overlay="false">
      <AlertDialogHeader>
        <AlertDialogTitle>Create your first zone</AlertDialogTitle>
        <AlertDialogDescription>{{ canManageZones ? 'There are no zones yet. Create one to start building your map.' : 'There are no zones yet. Ask someone with permission to create one.' }}</AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>

        <!-- New Zone -->
        <AlertDialogAction variant="primary" :disabled="!canManageZones || creatingZone" @click.prevent="createZone">New Zone</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
