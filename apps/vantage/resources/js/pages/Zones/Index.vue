<script setup lang="ts">
import {MoveUpRight, Check, Circle, Copy, Diamond, Eraser, Hand, LoaderCircle, Lock, LockOpen, MousePointer2, Pencil, Slash, Square, StickyNote, Trash2, Triangle, Type} from '@lucide/vue';
import {http} from '@inertiajs/vue3';
import {Button} from 'workspace-packages/ui/button';
import {ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger} from 'workspace-packages/ui/context-menu';
import {Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from 'workspace-packages/ui/dialog';
import {Input} from 'workspace-packages/ui/input';
import {Kbd} from 'workspace-packages/ui/kbd';
import {Sidebar, SidebarContent, SidebarFooter, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarSeparator} from 'workspace-packages/ui/sidebar';
import {Tooltip, TooltipContent, TooltipTrigger} from 'workspace-packages/ui/tooltip';
import {createCanvas} from 'workspace-packages/ui-engines/canvas';
import type {CanvasEngine, CanvasState, CanvasTool} from 'workspace-packages/ui-engines/canvas';
import type {CanvasCamera, CanvasMeasurementConfig, CanvasSerializedDocument} from 'workspace-packages/ui-engines/canvas';
import type {Component} from 'vue';
import {computed, onBeforeUnmount, onMounted, ref, shallowRef} from 'vue';
import {toast} from 'vue-sonner';
import {store, update} from '@/routes/zones';

// region --- Zone Saving ------------------------------------------------------------------------------------------------------------------
type ZoneSettings = {gridSize: number; measurement: CanvasMeasurementConfig; camera?: CanvasCamera};

// endregion

const props = defineProps<{zones: {uid: string; name: string; document: CanvasSerializedDocument; settings: ZoneSettings}[]; canManageZones: boolean; newZoneUid: string}>();

// region --- Zone Saving ------------------------------------------------------------------------------------------------------------------
const activeZone = props.zones[0] ?? null;
const zoneUid = ref(activeZone?.uid ?? props.newZoneUid);
const zoneExists = ref(!!activeZone);
const syncStatus = ref<'synced' | 'saving' | 'error' | 'pending'>('synced');
const zoneSettings: ZoneSettings = activeZone?.settings ?? {gridSize: 15, measurement: {system: 'metric', baseUnit: 'm', unitsPerGridSpace: 0.25, display: 'auto', labels: true}};
const initialCamera: CanvasCamera = zoneSettings.camera ?? {x: 0, y: 0, zoom: 1};
let lastSavedSnapshot = JSON.stringify({document: activeZone?.document ?? {version: 1, background: 'transparent', shapes: []}, camera: initialCamera});
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let saveInProgress = false;

function warnUnsavedChanges(event: BeforeUnloadEvent) {
  if (canvasEngine.value && getSaveSnapshot(canvasEngine.value) !== lastSavedSnapshot) {
    event.preventDefault();
  }
}

function getSaveSnapshot(engine: CanvasEngine): string {
  return JSON.stringify({document: engine.getSerializedDocument(), camera: engine.getState().camera});
}

function scheduleSave() {
  if (!props.canManageZones || !canvasEngine.value) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function () {
 void saveZone(); 
}, 800);
}

async function saveZone() {
  if (!props.canManageZones || !canvasEngine.value || saveInProgress) {
    return;
  }

  const document = canvasEngine.value.getSerializedDocument();
  const camera = canvasEngine.value.getState().camera;
  const snapshot = JSON.stringify({document, camera});
  if (snapshot === lastSavedSnapshot) return;
  saveInProgress = true;
  syncStatus.value = 'saving';
  try {
    const response = await http.getClient().request({
      method: zoneExists.value ? 'put' : 'post',
      url: zoneExists.value ? update.url(zoneUid.value) : store.url(),
      headers: {Accept: 'application/json', 'Content-Type': 'application/json'},
      data: JSON.stringify({uid: zoneUid.value, name: activeZone?.name ?? 'Zone', document, settings: {...zoneSettings, camera}}),
    });
    if (response.status < 200 || response.status >= 300) throw new Error('Zone save failed');
    zoneExists.value = true;
    lastSavedSnapshot = snapshot;
    syncStatus.value = 'synced';

    if (canvasEngine.value && getSaveSnapshot(canvasEngine.value) !== snapshot) {
      scheduleSave();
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

function toggleShapeSelection(id: string) {
  if (!canvasEngine.value) return;
  const selected = canvasState.value?.selectedIds ?? [];
  canvasEngine.value.setSelection(selected.includes(id) ? selected.filter(function (selectedId) {
    return selectedId !== id;
  }) : [...selected, id]);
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

  engine.setSelection([id]);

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

function deleteContextShape() {
  if (contextShape.value && !contextShape.value.locked) {
    canvasEngine.value?.removeShapes([contextShape.value.id]);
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
      readOnly: !props.canManageZones,
      overlapEnabled: false,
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
</script>

<template>
  <div class="flex min-h-svh w-full justify-end">

    <!-- Tools -->
    <Sidebar side="left" size="icon" collapsible="none" class="min-h-svh shrink-0 border-r border-sidebar-border">

      <!-- Drawing tools -->
      <SidebarContent>
        <template v-for="(group, index) in toolGroups" :key="index">
          <SidebarSeparator v-if="index > 0" class="my-2" />

          <SidebarMenu class="gap-2">
            <SidebarMenuItem v-for="tool in group" :key="tool.tool">

              <!-- Tool -->
              <Tooltip>
                <TooltipTrigger as-child>
                  <SidebarMenuButton size="icon" :is-active="canvasState?.tool === tool.tool && !canvasState?.vertexEditingId" @click="selectTool(tool.tool)">
                    <component :is="tool.icon" />
                  </SidebarMenuButton>
                </TooltipTrigger>

                <!-- Tool name and shortcut -->
                <TooltipContent side="right" align="center">
                  <Kbd v-if="tool.shortcut" class="bg-secondary! text-secondary-foreground!">{{ tool.shortcut }}</Kbd> {{ tool.label }}
                </TooltipContent>
              </Tooltip>
            </SidebarMenuItem>
          </SidebarMenu>
        </template>
      </SidebarContent>
    </Sidebar>

    <div class="relative min-w-0 flex-1" @contextmenu.capture="selectContextShape">

      <div class="absolute top-3 left-3 z-10 flex gap-2">
        <Button v-for="zone in zones" :key="zone.uid" type="button" size="default" :variant="zone.uid === zoneUid ? 'primary' : 'secondary'" class="w-44">
          {{ zone.name }}
        </Button>
      </div>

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

          <!-- Duplicate -->
          <ContextMenuItem :disabled="contextShape.locked" @select="duplicateContextShape">
            <Copy/>
            Duplicate
          </ContextMenuItem>

          <!-- Separator -->
          <ContextMenuSeparator/>

          <!-- Delete -->
          <ContextMenuItem variant="destructive" :disabled="contextShape.locked" @select="deleteContextShape">
            <Trash2/>
            Delete
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
    </div>

    <!-- Details -->
    <Sidebar side="right" collapsible="none" class="min-h-svh border-l border-sidebar-border">

      <!-- Details -->
      <SidebarContent class="gap-2 p-4">
        <h2 class="text-sm font-semibold">Areas in Zone</h2>

        <!-- Select area -->
        <Button v-for="shape in canvasState?.shapes ?? []" :key="shape.id" type="button" size="default" :variant="canvasState?.selectedIds.includes(shape.id) ? 'primary' : 'outline'" class="w-full justify-start" @click="toggleShapeSelection(shape.id)">
          {{ shape.label }}
        </Button>
      </SidebarContent>

      <!-- Overview -->
      <SidebarFooter>
      </SidebarFooter>
    </Sidebar>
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
</template>
