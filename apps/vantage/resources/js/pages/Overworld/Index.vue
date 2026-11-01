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
import type {CanvasEngine as CanvasEngineInstance, CanvasState, CanvasTool} from 'workspace-packages/ui-engines/canvas';
import type {CanvasCamera, CanvasMeasurementConfig, CanvasSerializedDocument} from 'workspace-packages/ui-engines/canvas';
import type {DraggableEngine} from 'workspace-packages/ui-engines/draggable';
import type {Component, ComponentPublicInstance} from 'vue';
import {onBeforeUnmount, onMounted, reactive, shallowReactive} from 'vue';
import {toast} from 'vue-sonner';
import {store, update} from '@/routes/zones';
import {index as overworldIndex} from '@/routes/overworld';
import {update as updatePreference} from '@/routes/preferences';
import {update as updateZoneShape} from '@/routes/zone-shapes';

// region --- Zone Saving ------------------------------------------------------------------------------------------------------------------
type ZoneSettings = { gridSize: number; measurement: Pick<CanvasMeasurementConfig, 'system' | 'baseUnit' | 'unitsPerGridSpace' | 'display'> & { labels?: boolean }; camera?: CanvasCamera; labelsEnabled?: boolean; groupLabelsEnabled?: boolean };
type Zone = { uid: string; name: string; document: CanvasSerializedDocument; settings: ZoneSettings };
type ZoneShape = { shape_uid: string; description: string | null; [key: string]: unknown };
type OverworldPreferences = { overworld_camera: CanvasCamera | null; overworld_show_labels: boolean; overworld_show_group_labels: boolean; overworld_show_measurements: boolean };

// endregion

const props = defineProps<{ zones: Zone[]; selectedZone: (Zone & { shapes: ZoneShape[] }) | null; canManageZones: boolean; overworldPreferences: OverworldPreferences }>();

//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
//
// region --- Zone Config ------------------------------------------------------------------------------------------------------------------
const zoneConfig = reactive({
  settings: (props.selectedZone?.settings ?? {gridSize: 15, measurement: {system: 'metric', baseUnit: 'm', unitsPerGridSpace: 0.25, display: 'auto', labels: true}}) as ZoneSettings,

  get initialCamera(): CanvasCamera {
    return props.overworldPreferences.overworld_camera ?? {x: 0, y: 0, zoom: 1};
  },

  get initialSettings(): ZoneSettings {
    const settings = {...zoneConfig.settings};
    delete settings.camera;
    delete settings.labelsEnabled;
    delete settings.groupLabelsEnabled;
    settings.measurement = {...settings.measurement};
    delete settings.measurement.labels;

    return settings;
  },
});

// endregion

// region --- Canvas Engine ----------------------------------------------------------------------------------------------------------------
const CanvasEngine = shallowReactive({
  element: null as HTMLCanvasElement | null,
  engine: null as CanvasEngineInstance | null,
  state: null as CanvasState | null,
  themeObserver: null as MutationObserver | null,
  colorScheme: null as MediaQueryList | null,

  setElement(element: Element | ComponentPublicInstance | null): void {
    CanvasEngine.element = element instanceof HTMLCanvasElement ? element : null;
  },

  applyTheme(): void {
    const engine = CanvasEngine.engine;
    if (!engine) return;

    const styles = getComputedStyle(document.documentElement);
    const accent = styles.getPropertyValue('--accent').trim();
    const foreground = styles.getPropertyValue('--foreground').trim();
    const subtle = styles.getPropertyValue('--foreground-subtle').trim();
    const fill = `color-mix(in srgb, ${accent} 10%, transparent)`;
    const activeFill = `color-mix(in srgb, ${accent} 25%, transparent)`;

    engine.config.grid.dot.color = subtle;
    engine.config.alignment.guide.color = accent;
    engine.config.selection.outline = accent;
    engine.config.selection.handle.fill = foreground;
    engine.config.selection.handle.border = accent;
    engine.config.selection.marquee = fill;
    engine.config.shapes.text.color = foreground;
    engine.config.shapes.fill = fill;
    engine.config.shapes.stroke.color = accent;
    engine.config.shapes.hover.fill = activeFill;
    engine.config.shapes.selected.fill = activeFill;
    engine.config.shapes.label.text.color = foreground;
    engine.config.shapes.groupLabel.text.color = foreground;
    engine.config.measurements.connector = subtle;
    engine.config.measurements.text.color = foreground;
  },

  setup(): void {
    onMounted(function () {
      if (!CanvasEngine.element) return;

      window.addEventListener('beforeunload', zoneSave.warnUnsavedChanges);
      const styles = getComputedStyle(document.documentElement);
      const accent = styles.getPropertyValue('--accent').trim();
      const foreground = styles.getPropertyValue('--foreground').trim();
      const subtle = styles.getPropertyValue('--foreground-subtle').trim();

      CanvasEngine.engine = createCanvas({
        element: CanvasEngine.element,
        config: {
          readOnly: !props.canManageZones || !zones.hasSelection,

          document: zones.selected?.document ?? {
            version: 1,
            background: 'transparent',
            shapes: [],
            groups: [],
          },

          viewport: {
            camera: {
              x: zoneConfig.initialCamera.x,
              y: zoneConfig.initialCamera.y,
              zoom: zoneConfig.initialCamera.zoom,
            },

            wheel: {mode: 'zoom'},

            zoom: {
              enabled: true,
              min: 0.1,
              max: 5,
              step: 1.25,
              pinch: {enabled: true},
            },

            pan: {
              enabled: true,
            },

            rendering: {
              pixelRatio: Math.max(0.1, Math.min(8, CanvasEngine.element.ownerDocument.defaultView?.devicePixelRatio || 1)),
            },
          },

          tools: {
            activeTool: 'select',
            select: {enabled: true},
            hand: {enabled: true},
            draw: {enabled: true},
            eraser: {enabled: true},
            rectangle: {enabled: true},
            ellipse: {enabled: true},
            diamond: {enabled: true},
            triangle: {enabled: true},
            line: {enabled: true},
            arrow: {enabled: true},
            text: {enabled: true},
            note: {enabled: true},
          },

          grid: {
            enabled: true,
            size: zoneConfig.settings.gridSize,
            dot: {
              color: subtle,
              size: 1,
            },
            fade: {
              start: 12,
              end: 4,
            },
            snapping: {
              enabled: true,
            },
          },

          alignment: {
            enabled: true,
            guide: {
              color: accent,
              width: 1,
              dash: 'dashed',
              pulse: {
                duration: 1000,
                minOpacity: 0.75,
              },
            },
            snapping: {
              enabled: true,
              distance: 6,
            },
          },

          selection: {
            marquee: `color-mix(in srgb, ${accent} 10%, transparent)`,
            outline: accent,
            handle: {
              fill: foreground,
              border: accent,
              size: 6,
            },
          },

          shapes: {
            overlap: {enabled: false},

            text: {
              fontFamily: 'sans-serif',
              fontWeight: 'normal',
              fontSize: 14,
              color: foreground,
              lineHeight: 1.25,
              align: 'left',
            },

            fill: `color-mix(in srgb, ${accent} 10%, transparent)`,

            stroke: {
              color: accent,
              width: 2,
              dash: 'solid',
            },

            hover: {
              fill: `color-mix(in srgb, ${accent} 25%, transparent)`,
              pulse: {
                duration: 1000,
                minOpacity: 0.75,
              },
            },

            selected: {
              fill: `color-mix(in srgb, ${accent} 25%, transparent)`,
              pulse: {
                duration: 1000,
                minOpacity: 0.75,
              },
            },

            lock: {
              enabled: false,
              icon: {enabled: true},
            },

            label: {
              enabled: props.overworldPreferences.overworld_show_labels,
              text: {
                fontFamily: 'monospace',
                fontWeight: 'normal',
                fontSize: 12,
                color: foreground,
                lineHeight: 1.25,
              },
            },

            groupLabel: {
              enabled: props.overworldPreferences.overworld_show_group_labels,
              text: {
                fontFamily: 'monospace',
                fontWeight: 'normal',
                fontSize: 12,
                color: foreground,
                lineHeight: 1.25,
              },
            },
          },

          measurements: {
            enabled: props.overworldPreferences.overworld_show_measurements,
            system: zoneConfig.settings.measurement.system,
            baseUnit: zoneConfig.settings.measurement.baseUnit,
            unitsPerGridSpace: zoneConfig.settings.measurement.unitsPerGridSpace,
            display: zoneConfig.settings.measurement.display,
            connector: subtle,
            precision: 2,
            text: {
              fontFamily: 'monospace',
              fontSize: 12,
              color: foreground,
            },
          },

          shortcuts: {enabled: true},

          history: {enabled: true, limit: 100},

          limits: {maxShapes: 10000, maxPointsPerShape: 100000, maxTextLength: 100000},

          events: {
            onChange(next) {
              CanvasEngine.state = next;
              cameraPreference.schedule(next.camera);
              zoneSave.schedule();
            },
            onError(failure) {
              toast.error(failure.message);
            },
            onShapeDoubleClick(id) {
              void canvasShape.open(id);
            },
            onLabelDoubleClick(id) {
              editShapeLabelDialog.show(id);
            },
            onGroupLabelDoubleClick(id) {
              editGroupLabelDialog.show(id);
            },
            onLockDoubleClick: undefined,
          },
        },
      });

      CanvasEngine.state = CanvasEngine.engine.getState();
      CanvasEngine.applyTheme();
      CanvasEngine.themeObserver = new MutationObserver(CanvasEngine.applyTheme);
      CanvasEngine.themeObserver.observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme', 'class', 'style']});
      CanvasEngine.colorScheme = window.matchMedia('(prefers-color-scheme: dark)');
      CanvasEngine.colorScheme.addEventListener('change', CanvasEngine.applyTheme);
    });

    onBeforeUnmount(function () {
      window.removeEventListener('beforeunload', zoneSave.warnUnsavedChanges);
      clearTimeout(zoneSave.timer);
      clearTimeout(cameraPreference.timer);
      clearTimeout(displayPreference.timer);
      CanvasEngine.themeObserver?.disconnect();
      CanvasEngine.themeObserver = null;
      CanvasEngine.colorScheme?.removeEventListener('change', CanvasEngine.applyTheme);
      CanvasEngine.colorScheme = null;
      CanvasEngine.engine?.destroy();
      CanvasEngine.engine = null;
    });
  },
});

CanvasEngine.setup();

// endregion

// region --- Canvas Selection -------------------------------------------------------------------------------------------------------------
const canvasSelection = reactive({
  get canGroup(): boolean {
    const state = CanvasEngine.state;

    return !!state?.selectedIds.length && !state.shapes.some(function (shape) {
      return state.selectedIds.includes(shape.id) && shape.locked;
    });
  },
});

// endregion

// region --- Canvas Editor Tools ----------------------------------------------------------------------------------------------------------
const canvasEditorTools = shallowReactive({
  element: null as HTMLElement | null,
  engine: null as DraggableEngine | null,
  isOpen: !!props.selectedZone && props.zones.length > 0,
  transform: 'translate(0px, 0px)',

  setElement(element: Element | ComponentPublicInstance | null): void {
    canvasEditorTools.element = element instanceof HTMLElement ? element : null;
  },

  toggle(): void {
    canvasEditorTools.isOpen = !canvasEditorTools.isOpen;
  },

  setup(): void {
    onMounted(function () {
      if (!canvasEditorTools.element) return;

      canvasEditorTools.engine = createDraggable({
        element: canvasEditorTools.element,
        config: {
          handle: '[data-drag-handle]',
          bounds: 'parent',
          onChange(state) {
            canvasEditorTools.transform = state.transform;
          },
        },
      });
    });

    onBeforeUnmount(function () {
      canvasEditorTools.engine?.destroy();
      canvasEditorTools.engine = null;
    });
  },
});

canvasEditorTools.setup();

// endregion

// region --- Canvas Shape -----------------------------------------------------------------------------------------------------------------
const canvasShape = reactive({
  isOpen: false,
  shapeUid: null as string | null,
  records: [...(props.selectedZone?.shapes ?? [])] as ZoneShape[],
  description: '',
  saving: false,

  get name(): string {
    return this.shapeUid ? CanvasEngine.engine?.getShape(this.shapeUid)?.label ?? 'Shape' : 'Shape';
  },

  open(id: string): void {
    if (canvasShape.isOpen && canvasShape.shapeUid === id) {
      canvasShape.isOpen = false;

      return;
    }

    canvasShape.shapeUid = id;
    canvasShape.description = canvasShape.records.find(function (shape) {
      return shape.shape_uid === id;
    })?.description ?? '';
    canvasShape.isOpen = true;
  },

  async save(): Promise<void> {
    if (!canvasShape.shapeUid || canvasShape.saving || canvasLock.isLocked || !props.canManageZones) {
      return;
    }

    canvasShape.saving = true;
    const shapeUid = canvasShape.shapeUid;
    const description = canvasShape.description;

    try {
      const response = await http.getClient().request({
        method: 'put',
        url: updateZoneShape.url({zoneUid: (zones.selected?.uid ?? ''), shapeUid: shapeUid}),
        headers: {Accept: 'application/json', 'Content-Type': 'application/json'},
        data: JSON.stringify({description: description})
      });

      if (response.status < 200 || response.status >= 300) {
        throw new Error('Unable to save details');
      }

      const existing = canvasShape.records.find(function (shape) {
        return shape.shape_uid === shapeUid;
      });

      if (existing) {
        existing.description = description;
      } else {
        canvasShape.records.push({shape_uid: shapeUid, description: description});
      }

      toast.success('Details Saved');
    } catch {
      toast.error('Could not save details.');
    } finally {
      canvasShape.saving = false;
    }
  },

  close(): void {
    canvasShape.isOpen = false;
  },

  animate(element: Element, done: () => void, opening: boolean): void {
    const engine = CanvasEngine.engine;
    const canvas = CanvasEngine.element;
    const bounds = canvasShape.shapeUid ? engine?.getShapeBounds(canvasShape.shapeUid) : null;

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
  },

  animateEnter(element: Element, done: () => void): void {
    canvasShape.animate(element, done, true);
  },

  animateLeave(element: Element, done: () => void): void {
    canvasShape.animate(element, done, false);
  },
});

// endregion
// region --- Canvas Display ---------------------------------------------------------------------------------------------------------------
const canvasDisplay = reactive({
  showMeasurements: props.overworldPreferences.overworld_show_measurements,
  showLabels: props.overworldPreferences.overworld_show_labels,
  showGroupLabels: props.overworldPreferences.overworld_show_group_labels,

  toggleMeasurements(): void {
    if (!CanvasEngine.engine) return;

    canvasDisplay.showMeasurements = !canvasDisplay.showMeasurements;
    CanvasEngine.engine.config.measurements.enabled = canvasDisplay.showMeasurements;
    displayPreference.schedule();
  },

  toggleLabels(): void {
    if (!CanvasEngine.engine) return;

    canvasDisplay.showLabels = !canvasDisplay.showLabels;
    CanvasEngine.engine.config.shapes.label.enabled = canvasDisplay.showLabels;
    displayPreference.schedule();
  },

  toggleGroupLabels(): void {
    if (!CanvasEngine.engine) return;

    canvasDisplay.showGroupLabels = !canvasDisplay.showGroupLabels;
    CanvasEngine.engine.config.shapes.groupLabel.enabled = canvasDisplay.showGroupLabels;
    displayPreference.schedule();
  },
});

// endregion
// region --- Canvas Context Menu ----------------------------------------------------------------------------------------------------------
const canvasContextMenu = reactive({
  shapeUid: null as string | null,

  get shape(): CanvasState['shapes'][number] | null {
    return CanvasEngine.state?.shapes.find(function (shape) {
      return shape.id === canvasContextMenu.shapeUid;
    }) ?? null;
  },

  select(event: MouseEvent): void {
    if (!props.canManageZones || canvasLock.isLocked) {
      event.preventDefault();

      return;
    }

    const engine = CanvasEngine.engine;

    if (!engine) {
      event.preventDefault();

      return;
    }

    const point = engine.getCanvasPointFromClient(event.clientX, event.clientY);
    const id = engine.getShapeAtPoint(point.x, point.y);

    if (!id) {
      canvasContextMenu.shapeUid = null;
      event.preventDefault();

      return;
    }

    if (!engine.getState().selectedIds.includes(id)) {
      engine.setSelection([id]);
    }

    if (!engine.getState().selectedIds.includes(id)) {
      canvasContextMenu.shapeUid = null;
      event.preventDefault();

      return;
    }

    canvasContextMenu.shapeUid = id;
  },

  toggleLock(): void {
    if (!canvasLock.isLocked && canvasContextMenu.shape && CanvasEngine.engine?.config.shapes.lock.enabled) {
      CanvasEngine.engine?.setShape(canvasContextMenu.shape.id, {
        locked: !canvasContextMenu.shape.locked,
      });
    }
  },

  merge(): void {
    const engine = CanvasEngine.engine;

    if (!engine || !props.canManageZones || canvasLock.isLocked) {
      return;
    }

    const mergedId = engine.applyShapeMerge(engine.getState().selectedIds);

    if (mergedId) {
      canvasContextMenu.shapeUid = mergedId;
      CanvasEngine.element?.focus();
    }
  },

  addSelectionToGroup(id: string): void {
    const engine = CanvasEngine.engine;

    if (!engine || !props.canManageZones || canvasLock.isLocked || !canvasSelection.canGroup) {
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
  },
});

// endregion
// region --- Edit Shape Label Dialog ------------------------------------------------------------------------------------------------------
const editShapeLabelDialog = reactive({
  isOpen: false,
  shapeUid: null as string | null,
  label: '',

  setOpen(open: boolean): void {
    editShapeLabelDialog.isOpen = open;
  },

  show(shapeUid: string): void {
    const shape = CanvasEngine.engine?.getShape(shapeUid);

    if (!props.canManageZones || canvasLock.isLocked || !shape || shape.locked) {
      return;
    }

    editShapeLabelDialog.shapeUid = shape.id;
    editShapeLabelDialog.label = shape.label;
    editShapeLabelDialog.isOpen = true;
  },

  handleSubmit(): void {
    if (canvasLock.isLocked || !editShapeLabelDialog.shapeUid || !CanvasEngine.engine) {
      return;
    }

    const shape = CanvasEngine.engine.getShape(editShapeLabelDialog.shapeUid);
    if (!shape || shape.locked) return;
    const label = editShapeLabelDialog.label.trim();

    if (!label) {
      toast.error('Label is required.');

      return;
    }

    if (label === shape.label || CanvasEngine.engine.setShape(shape.id, {label: label})) {
      editShapeLabelDialog.isOpen = false;
    }
  },
});

// endregion
// region --- Edit Group Label Dialog ------------------------------------------------------------------------------------------------------
const editGroupLabelDialog = reactive({
  isOpen: false,
  groupUid: null as string | null,
  label: '',

  setOpen(open: boolean): void {
    editGroupLabelDialog.isOpen = open;
  },

  show(groupUid: string): void {
    const group = CanvasEngine.engine?.getState().groups.find(function (item) {
      return item.id === groupUid;
    });

    if (!props.canManageZones || canvasLock.isLocked || !group) {
      return;
    }

    editGroupLabelDialog.groupUid = group.id;
    editGroupLabelDialog.label = group.label;
    editGroupLabelDialog.isOpen = true;
  },

  handleSubmit(): void {
    const engine = CanvasEngine.engine;
    const label = editGroupLabelDialog.label.trim();

    if (!engine || !props.canManageZones || canvasLock.isLocked || !editGroupLabelDialog.groupUid) {
      return;
    }

    if (!label) {
      toast.error('Group name is required.');

      return;
    }

    if (label.length > engine.config.limits.maxTextLength) {
      toast.error('Group name is too long.');

      return;
    }

    const group = engine.getState().groups.find(function (item) {
      return item.id === editGroupLabelDialog.groupUid;
    });

    if (group && (group.label === label || engine.renameGroup(group.id, label))) {
      editGroupLabelDialog.isOpen = false;
    } else {
      toast.error('The group could not be renamed.');
    }
  },
});

// endregion
// region --- Create Shape Group Dialog ----------------------------------------------------------------------------------------------------
const createShapeGroupDialog = reactive({
  isOpen: false,
  label: '',
  shapeUids: [] as string[],

  setOpen(open: boolean): void {
    createShapeGroupDialog.isOpen = open;
  },

  show(): void {
    if (!props.canManageZones || canvasLock.isLocked || !canvasSelection.canGroup) {
      return;
    }

    createShapeGroupDialog.shapeUids = CanvasEngine.engine?.getState().selectedIds ?? [];
    createShapeGroupDialog.label = '';
    createShapeGroupDialog.isOpen = true;
  },

  handleSubmit(): void {
    const engine = CanvasEngine.engine;
    const label = createShapeGroupDialog.label.trim();

    if (!engine || !props.canManageZones || canvasLock.isLocked) {
      return;
    }

    if (!label) {
      toast.error('Group name is required.');

      return;
    }

    if (label.length > engine.config.limits.maxTextLength) {
      toast.error('Group name is too long.');

      return;
    }

    if (createShapeGroupDialog.shapeUids.length && engine.createGroup(label, createShapeGroupDialog.shapeUids)) {
      createShapeGroupDialog.isOpen = false;
    } else {
      toast.error('The selected shapes could not be grouped.');
    }
  },
});

// endregion
// region --- Canvas Tools -----------------------------------------------------------------------------------------------------------------
const canvasTools = shallowReactive({
  groups: [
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
  ] as { label: string; shortcut?: string; icon: Component; tool: CanvasTool }[][],

  select(tool: CanvasTool): void {
    if (!CanvasEngine.engine || !CanvasEngine.state?.config.tools[tool].enabled) {
      return;
    }

    if (CanvasEngine.state?.vertexEditingId) {
      CanvasEngine.engine.applyVertexChanges();
    }

    CanvasEngine.engine.config.tools.activeTool = tool;
    CanvasEngine.element?.focus();
  }
});

// endregion
// region --- Zone Save --------------------------------------------------------------------------------------------------------------------
const cameraPreference = shallowReactive({
  camera: {...zoneConfig.initialCamera} as CanvasCamera,
  saved: JSON.stringify(zoneConfig.initialCamera),
  timer: undefined as ReturnType<typeof setTimeout> | undefined,
  pending: null as Promise<boolean> | null,

  schedule(camera: CanvasCamera): void {
    cameraPreference.camera = {...camera};
    clearTimeout(cameraPreference.timer);

    if (JSON.stringify(cameraPreference.camera) === cameraPreference.saved) {
      return;
    }

    cameraPreference.timer = setTimeout(function () {
      void cameraPreference.save();
    }, 500);
  },

  async save(): Promise<boolean> {
    clearTimeout(cameraPreference.timer);

    if (cameraPreference.pending) {
      const success = await cameraPreference.pending;
      if (!success) return false;
    }

    while (JSON.stringify(cameraPreference.camera) !== cameraPreference.saved) {
      const camera = {...cameraPreference.camera};
      cameraPreference.pending = http.getClient().request({
        method: 'put',
        url: updatePreference.url(),
        headers: {Accept: 'application/json', 'Content-Type': 'application/json'},
        data: JSON.stringify({overworld_camera: camera}),
      }).then(function (response) {
        return response.status >= 200 && response.status < 300;
      }).catch(function () {
        return false;
      });
      const success = await cameraPreference.pending;
      cameraPreference.pending = null;

      if (!success) {
        toast.error('Could not save camera position.');

        return false;
      }

      cameraPreference.saved = JSON.stringify(camera);
    }

    return true;
  },
});

const displayPreference = shallowReactive({
  saved: JSON.stringify({
    overworld_show_labels: props.overworldPreferences.overworld_show_labels,
    overworld_show_group_labels: props.overworldPreferences.overworld_show_group_labels,
    overworld_show_measurements: props.overworldPreferences.overworld_show_measurements,
  }),
  timer: undefined as ReturnType<typeof setTimeout> | undefined,
  pending: null as Promise<boolean> | null,

  snapshot(): string {
    return JSON.stringify({
      overworld_show_labels: canvasDisplay.showLabels,
      overworld_show_group_labels: canvasDisplay.showGroupLabels,
      overworld_show_measurements: canvasDisplay.showMeasurements,
    });
  },

  schedule(): void {
    clearTimeout(displayPreference.timer);

    if (displayPreference.snapshot() === displayPreference.saved) {
      return;
    }

    displayPreference.timer = setTimeout(function () {
      void displayPreference.save();
    }, 500);
  },

  async save(): Promise<boolean> {
    clearTimeout(displayPreference.timer);

    if (displayPreference.pending) {
      const success = await displayPreference.pending;
      if (!success) return false;
    }

    while (displayPreference.snapshot() !== displayPreference.saved) {
      const snapshot = displayPreference.snapshot();
      displayPreference.pending = http.getClient().request({
        method: 'put',
        url: updatePreference.url(),
        headers: {Accept: 'application/json', 'Content-Type': 'application/json'},
        data: snapshot,
      }).then(function (response) {
        return response.status >= 200 && response.status < 300;
      }).catch(function () {
        return false;
      });
      const success = await displayPreference.pending;
      displayPreference.pending = null;

      if (!success) {
        toast.error('Could not save display preferences.');

        return false;
      }

      displayPreference.saved = snapshot;
    }

    return true;
  },
});

const zoneSave = reactive({
  status: 'synced' as 'synced' | 'saving' | 'error',
  lastSavedSnapshot: JSON.stringify({document: props.selectedZone?.document ?? {version: 1, background: 'transparent', shapes: []}, settings: zoneConfig.initialSettings}),
  timer: undefined as ReturnType<typeof setTimeout> | undefined,
  inProgress: false,

  warnUnsavedChanges(event: BeforeUnloadEvent): void {
    if (JSON.stringify(cameraPreference.camera) !== cameraPreference.saved || displayPreference.snapshot() !== displayPreference.saved || (props.canManageZones && zones.selected && CanvasEngine.engine && zoneSave.getSnapshot(CanvasEngine.engine) !== zoneSave.lastSavedSnapshot)) {
      event.preventDefault();
    }
  },

  getSnapshot(engine: CanvasEngineInstance): string {
    return JSON.stringify({document: engine.getSerializedDocument(), settings: zoneSave.getSettings()});
  },

  getSettings(): ZoneSettings {
    return zoneConfig.initialSettings;
  },

  schedule(): void {
    if (!props.canManageZones || !zones.selected || !CanvasEngine.engine) {
      return;
    }

    clearTimeout(zoneSave.timer);

    if (!zoneSave.inProgress && zoneSave.getSnapshot(CanvasEngine.engine) === zoneSave.lastSavedSnapshot) {
      zoneSave.status = 'synced';

      return;
    }

    zoneSave.status = 'saving';
    zoneSave.timer = setTimeout(function () {
      void zoneSave.save();
    }, 500);
  },

  async save(): Promise<void> {
    if (!props.canManageZones || !zones.selected || !CanvasEngine.engine || zoneSave.inProgress) {
      return;
    }

    const document = CanvasEngine.engine.getSerializedDocument();
    const settings = zoneSave.getSettings();
    const snapshot = JSON.stringify({document: document, settings: settings});

    if (snapshot === zoneSave.lastSavedSnapshot) {
      zoneSave.status = 'synced';

      return;
    }

    zoneSave.inProgress = true;
    zoneSave.status = 'saving';

    try {
      const response = await http.getClient().request({
        method: 'put',
        url: update.url((zones.selected?.uid ?? '')),
        headers: {Accept: 'application/json', 'Content-Type': 'application/json'},
        data: JSON.stringify({uid: (zones.selected?.uid ?? ''), name: zones.selected?.name ?? 'Zone', document: document, settings: settings}),
      });

      if (response.status < 200 || response.status >= 300) {
        throw new Error('Zone save failed');
      }

      zoneSave.lastSavedSnapshot = snapshot;

      if (CanvasEngine.engine && zoneSave.getSnapshot(CanvasEngine.engine) !== snapshot) {
        zoneSave.schedule();
      } else {
        zoneSave.status = 'synced';
      }
    } catch {
      zoneSave.status = 'error';
    } finally {
      zoneSave.inProgress = false;
    }
  },
});

// endregion
// region --- Zones ------------------------------------------------------------------------------------------------------------------------
const zones = shallowReactive({
  items: [...props.zones] as Zone[],
  selected: props.selectedZone,
  creating: false,
  promptOpen: !props.selectedZone && props.zones.length === 0,

  setPromptOpen(open: boolean): void {
    zones.promptOpen = open;
  },

  get hasSelection(): boolean {
    return !!zones.selected && zones.items.length > 0;
  },

  async create(): Promise<void> {
    if (!props.canManageZones || zones.creating) return;

    zones.creating = true;
    const uid = crypto.randomUUID();
    const name = 'Zone';
    const document: CanvasSerializedDocument = {version: 1, background: 'transparent', shapes: [], groups: []};
    const settings: ZoneSettings = {gridSize: 15, measurement: {system: 'metric', baseUnit: 'm', unitsPerGridSpace: 0.25, display: 'auto'}};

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

      zones.items = [...zones.items, {uid: uid, name: name, document: document, settings: settings}];
      await zones.select(uid);
    } catch {
      toast.error('Could not create zone.');
    } finally {
      zones.creating = false;
    }
  },

  async select(uid: string): Promise<void> {
    if (zoneSave.inProgress) {
      toast.error('Wait for the current zone to finish saving.');

      return;
    }

    clearTimeout(zoneSave.timer);

    if (!await cameraPreference.save()) return;
    if (!await displayPreference.save()) return;

    if (props.canManageZones && zones.selected && CanvasEngine.engine && zoneSave.getSnapshot(CanvasEngine.engine) !== zoneSave.lastSavedSnapshot) {
      await zoneSave.save();

      if (zoneSave.getSnapshot(CanvasEngine.engine) !== zoneSave.lastSavedSnapshot) {
        toast.error('Save the current zone before switching.');

        return;
      }
    }

    window.location.assign(overworldIndex.url({query: {zone: uid}}));
  },
});

// endregion
// region --- Canvas Lock ------------------------------------------------------------------------------------------------------------------
const canvasLock = reactive({
  isLocked: false,

  toggle(): void {
    if (!CanvasEngine.engine || !props.canManageZones || !zones.hasSelection) {
      return;
    }

    canvasLock.isLocked = !canvasLock.isLocked;
    CanvasEngine.engine.config.readOnly = canvasLock.isLocked;
  },
});

// endregion
</script>

<template>
  <div class="flex min-h-0 min-w-0 flex-1 flex-col">
    <div class="flex min-h-0 w-full flex-1 justify-end">

      <div class="relative min-w-0 flex-1" @contextmenu.capture="canvasContextMenu.select">

        <div v-show="zones.hasSelection && canvasEditorTools.isOpen" :ref="canvasEditorTools.setElement" class="absolute top-4 left-4 z-10" :style="{transform: canvasEditorTools.transform}">

          <!-- Editor Tools -->
          <Card class="gap-2 py-3">
            <CardHeader data-drag-handle class="cursor-grab touch-none px-3 active:cursor-grabbing">
              <CardTitle class="flex items-center gap-2 text-sm">
                <GripVertical class="size-4"/>
                Editor Tools
              </CardTitle>
            </CardHeader>

            <CardContent class="gap-1 px-3">
              <template v-for="(group, index) in canvasTools.groups" :key="index">

                <!-- Separator -->
                <Separator v-if="index > 0"/>

                <div class="flex gap-1">

                  <!-- Tool -->
                  <Tooltip v-for="tool in group" :key="tool.tool">
                    <TooltipTrigger as-child>

                      <!-- Tool -->
                      <Button type="button" size="icon" :disabled="!CanvasEngine.state?.config.tools[tool.tool].enabled || (CanvasEngine.state.readOnly && tool.tool !== 'select' && tool.tool !== 'hand')"
                              :variant="CanvasEngine.state?.tool === tool.tool && !CanvasEngine.state?.vertexEditingId ? 'primary' : 'ghost'" @click="canvasTools.select(tool.tool)">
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

        <Transition :css="false" @enter="canvasShape.animateEnter" @leave="canvasShape.animateLeave">

          <!-- Shape details -->
          <Card v-if="zones.hasSelection && canvasShape.isOpen" class="absolute top-8 right-8 bottom-8 z-20 w-full max-w-4xl">
            <CardHeader>
              <CardTitle>{{ canvasShape.name }}</CardTitle>
            </CardHeader>

            <CardContent>

              <!-- Close -->
              <Button type="button" size="sm" variant="ghost" @click="canvasShape.close">
                Close
              </Button>

              <Label for="shape-description">Description</Label>

              <!-- Description -->
              <Textarea id="shape-description" v-model="canvasShape.description" :disabled="!canManageZones || canvasLock.isLocked"/>

              <!-- Save -->
              <Button type="button" size="sm" variant="primary" :disabled="canvasShape.saving || !canManageZones || canvasLock.isLocked" @click="canvasShape.save">
                Save
              </Button>
            </CardContent>
          </Card>
        </Transition>

        <div v-if="canManageZones" class="absolute bottom-3 right-3 z-10 flex items-center gap-1 text-xs text-foreground-muted">
          <LoaderCircle v-if="zoneSave.status === 'saving'" class="size-3 animate-spin"/>
          <Check v-else-if="zoneSave.status === 'synced'" class="size-3"/>
          <span v-if="zoneSave.status === 'saving'">Saving</span>
          <span v-else-if="zoneSave.status === 'synced'">Synced</span>

          <!-- Save -->
          <Button v-else-if="zoneSave.status === 'error'" type="button" size="sm" variant="outline" @click="zoneSave.save">
            Save
          </Button>
        </div>

        <!-- Shape actions -->
        <ContextMenu>
          <ContextMenuTrigger as-child>
            <canvas :ref="CanvasEngine.setElement" class="absolute inset-0 block size-full touch-none outline-none"> Your browser needs Canvas 2D support.</canvas>
          </ContextMenuTrigger>

          <ContextMenuContent v-if="canvasContextMenu.shape">

            <!-- Edit label -->
            <ContextMenuItem :disabled="canvasContextMenu.shape.locked" @select="editShapeLabelDialog.show(canvasContextMenu.shape.id)">
              <Pencil/>
              Edit Label
            </ContextMenuItem>

            <!-- Lock -->
            <ContextMenuItem v-if="CanvasEngine.engine?.config.shapes.lock.enabled" @select="canvasContextMenu.toggleLock">
              <LockOpen v-if="canvasContextMenu.shape.locked"/>
              <Lock v-else/>
              {{ canvasContextMenu.shape.locked ? 'Unlock' : 'Lock' }}
            </ContextMenuItem>

            <!-- Merge shapes -->
            <ContextMenuItem v-if="(CanvasEngine.state?.selectedIds.length ?? 0) > 1" :disabled="!canvasSelection.canGroup" @select="canvasContextMenu.merge">
              <Combine/>
              Merge shapes
            </ContextMenuItem>

            <!-- Group -->
            <ContextMenuSub>
              <ContextMenuSubTrigger :disabled="!canvasSelection.canGroup">
                <Group/>
                Group
              </ContextMenuSubTrigger>
              <ContextMenuSubContent>

                <!-- New Group -->
                <ContextMenuItem @select="createShapeGroupDialog.show">
                  New Group
                </ContextMenuItem>

                <!-- Separator -->
                <ContextMenuSeparator v-if="CanvasEngine.state?.groups.length"/>

                <!-- Add selection to group -->
                <ContextMenuItem v-for="group in CanvasEngine.state?.groups ?? []" :key="group.id" @select="canvasContextMenu.addSelectionToGroup(group.id)">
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
        <Button type="button" size="sm" variant="secondary" :disabled="!zones.hasSelection || !canManageZones || zones.creating" @click="zones.create">
          <Plus/>
          New Zone
        </Button>

        <!-- Zone -->
        <Button v-for="zone in zones.items" :key="zone.uid" type="button" size="sm" :variant="zone.uid === zones.selected?.uid ? 'primary' : 'secondary'" class="w-32" @click="zones.select(zone.uid)">
          {{ zone.name }}
        </Button>
      </div>

      <!-- Separator -->
      <Separator orientation="vertical" class="h-control-height-sm! bg-secondary"/>

      <!-- Editor Tools -->
      <Button type="button" size="sm" variant="secondary" :disabled="!zones.hasSelection" :class="[{'brightness-50': !zones.hasSelection || !canvasEditorTools.isOpen}]" @click="canvasEditorTools.toggle">
        <Wrench/>
        Editor Tools
      </Button>

      <!-- Lock Map -->
      <Button type="button" size="sm" :variant="canvasLock.isLocked ? 'secondary' : 'secondary'" :disabled="!zones.hasSelection || !canManageZones" :class="[{'brightness-50': !zones.hasSelection || !canvasLock.isLocked}]" @click="canvasLock.toggle">
        <Lock/>
        Lock Map
      </Button>

      <!-- Separator -->
      <Separator orientation="vertical" class="h-control-height-sm! bg-secondary"/>

      <!-- Labels -->
      <Button type="button" size="sm" :variant="canvasDisplay.showLabels ? 'secondary' : 'secondary'" :disabled="!zones.hasSelection" :class="[{'brightness-50': !zones.hasSelection || !canvasDisplay.showLabels}]" @click="canvasDisplay.toggleLabels">
        <Tag/>
        Labels
      </Button>

      <!-- Group Labels -->
      <Button type="button" size="sm" :variant="canvasDisplay.showGroupLabels ? 'secondary' : 'secondary'" :disabled="!zones.hasSelection" :class="[{'brightness-50': !zones.hasSelection || !canvasDisplay.showGroupLabels}]"
              @click="canvasDisplay.toggleGroupLabels">
        <Group/>
        Group Labels
      </Button>

      <!-- Measurements -->
      <Button type="button" size="sm" :variant="canvasDisplay.showMeasurements ? 'secondary' : 'secondary'" :disabled="!zones.hasSelection" :class="[{'brightness-50': !zones.hasSelection || !canvasDisplay.showMeasurements}]"
              @click="canvasDisplay.toggleMeasurements">
        <Ruler/>
        Measurements
      </Button>

    </div>
  </div>

  <!-- Edit Label -->
  <Dialog
      :open="editShapeLabelDialog.isOpen"
      :dismissible="true"
      :processing="false"
      @update:open="editShapeLabelDialog.setOpen">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Edit Label</DialogTitle>
        <DialogDescription>Enter a name for this shape.</DialogDescription>
      </DialogHeader>

      <div>
        <form id="shape-label-form" @submit.prevent="editShapeLabelDialog.handleSubmit">

          <!-- Shape Label -->
          <Input
              id="shape-label"
              type="text"
              v-model="editShapeLabelDialog.label"
              placeholder="Class A-2"
              required
              autofocus/>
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

  <!-- Edit Group Label -->
  <Dialog
    :open="editGroupLabelDialog.isOpen"
    :dismissible="true"
    :processing="false"
    @update:open="editGroupLabelDialog.setOpen">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Edit Group Label</DialogTitle>
        <DialogDescription>Enter a name for this group.</DialogDescription>
      </DialogHeader>

      <div>
        <form id="edit-group-label-form" @submit.prevent="editGroupLabelDialog.handleSubmit">

          <!-- Group label -->
          <Input
            id="edit-group-label"
            type="text"
            v-model="editGroupLabelDialog.label"
            placeholder="Group name"
            required
            :maxlength="CanvasEngine.engine?.config.limits.maxTextLength"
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

        <!-- Save -->
        <Button type="submit" size="default" variant="primary" form="edit-group-label-form">
          Save
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

  <!-- New Group -->
  <Dialog
      :open="createShapeGroupDialog.isOpen"
      :dismissible="true"
      :processing="false"
      @update:open="createShapeGroupDialog.setOpen">
    <DialogContent>
      <DialogHeader>
        <DialogTitle>New Group</DialogTitle>
        <DialogDescription>Enter a name for the selected shapes.</DialogDescription>
      </DialogHeader>

      <div>
        <form id="canvas-group-form" @submit.prevent="createShapeGroupDialog.handleSubmit">

          <!-- Group name -->
          <Input
              id="canvas-group-name"
              type="text"
              v-model="createShapeGroupDialog.label"
              placeholder="Group name"
              required
              :maxlength="CanvasEngine.engine?.config.limits.maxTextLength"
              autofocus/>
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
      :open="zones.promptOpen && !zones.selected && zones.items.length === 0"
      :dismissible="false"
      :processing="zones.creating"
      @update:open="zones.setPromptOpen">
    <AlertDialogContent :overlay="false">
      <AlertDialogHeader>
        <AlertDialogTitle>Create your first zone</AlertDialogTitle>
        <AlertDialogDescription>{{ canManageZones ? 'There are no zones yet. Create one to start building your map.' : 'There are no zones yet. Ask someone with permission to create one.' }}</AlertDialogDescription>
      </AlertDialogHeader>

      <AlertDialogFooter>

        <!-- New Zone -->
        <AlertDialogAction variant="primary" :disabled="!canManageZones || zones.creating" @click.prevent="zones.create">New Zone</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
