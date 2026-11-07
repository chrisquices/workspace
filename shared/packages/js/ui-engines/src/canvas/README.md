# Canvas engine

Canvas is the reference implementation for the shared [UI engine configuration requirements](../../../../README.md#ui-engines). Those requirements define the standard for every engine.

The canvas engine remains independent of application domains. Shape data, grouping, selection, drawing, splitting, and merging contain no application-specific identities or workflows. Shapes use the built-in types: draw, ellipse, polygon, line, arrow, text, and note, with rectangle, diamond, and triangle accepted as polygon presets. Documents and clipboard imports with unsupported shape types are rejected in full with an error; existing canvas content is retained.

## Configuration

Create the engine with a mounted `HTMLCanvasElement` and a `config` object. `config: {}` uses the defaults. This example spells out the current configuration, including the empty default document; `canvasElement` is the application's canvas element:

```ts
import {createCanvas} from 'workspace-packages/ui-engines/canvas';

const canvas = createCanvas({
    element: canvasElement,
    config: {
        readOnly: false,
        document: {
            version: 1,
            background: '#ffffff',
            shapes: [],
            groups: [],
        },
        viewport: {
            camera: {x: 0, y: 0, zoom: 1},
            wheel: {mode: 'pan'},
            zoom: {enabled: true, min: 0.05, max: 16, step: 1.25, pinch: {enabled: true}},
            pan: {enabled: true, dragPan: {enabled: true}},
            rendering: {pixelRatio: undefined},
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
        grid: {enabled: false, size: 20, dot: {color: '#94a3b866', size: 1.5}, fade: {start: 12, end: 4}, snapping: {enabled: true}},
        alignment: {enabled: true, guide: {color: '#e11d48', width: 1, dash: 'dashed', pulse: {duration: 1000, minOpacity: 0.75}}, snapping: {enabled: true, distance: 6}},
        selection: {marquee: '#2563eb18', outline: '#2563eb', handle: {fill: '#ffffff', border: '#2563eb', size: 6}},
        shapes: {
            overlap: {enabled: true},
            text: {fontFamily: 'sans-serif', fontWeight: 'normal', fontSize: 24, color: '#1f2937', lineHeight: 1.25, align: 'left'},
            fill: 'transparent',
            stroke: {color: '#1f2937', width: 2, dash: 'solid'},
            hover: {fill: undefined, pulse: {duration: 1000, minOpacity: 0.75}},
            selected: {fill: undefined, pulse: {duration: 1000, minOpacity: 0.75}},
            lock: {enabled: true, icon: {enabled: true}},
            label: {enabled: true, text: {fontFamily: 'monospace', fontWeight: 'normal', fontSize: 12, color: '#1f2937', lineHeight: 1.25}},
            groupLabel: {enabled: true, text: {fontFamily: 'monospace', fontWeight: 'normal', fontSize: 12, color: '#1f2937', lineHeight: 1.25}},
        },
        measurements: {enabled: false, system: 'metric', baseUnit: 'm', unitsPerGridSpace: 1, display: 'auto', connector: undefined, precision: 2, text: {fontFamily: 'monospace', fontSize: 12, color: '#1f2937'}},
        shortcuts: {enabled: true},
        history: {enabled: true, limit: 100},
        limits: {maxShapes: 10000, maxPointsPerShape: 100000, maxTextLength: 100000},
        events: {
            onChange: undefined,
            onError: undefined,
            onShapeDoubleClick: undefined,
            onLabelDoubleClick: undefined,
            onGroupLabelDoubleClick: undefined,
            onLockDoubleClick: undefined,
        },
    },
});
```

Configuration uses only these nested settings. Unknown option keys are rejected; removed flat keys have no compatibility aliases. Omitted settings use their defaults at initialization. A parent `enabled: false` gates all nested behavior while retaining its child settings and document data. Re-enabling the parent restores the retained child settings. The optional `document` supplies document data; it is separate from the `shapes` settings that control creation defaults and presentation.

## Reactive configuration

Write through `canvas.config` to change settings. Non-document object assignments merge nested partial values into the current settings:

```ts
canvas.config.viewport = {zoom: {max: 8}};
canvas.config.viewport.camera = {x: 100};
canvas.config.shapes = {stroke: {color: '#334155'}, hover: {pulse: {duration: 1500}}};
canvas.config.measurements.enabled = true;
```

These writes preserve sibling fields, including the current camera `y` and `zoom`, the zoom minimum and pinch setting, and other shape defaults. Assigning `{}` does not reset a section. Omitted fields and `undefined` for required settings retain their current values. Optional event callbacks, hover/selected fills, measurement connector color, and rendering pixel ratio can be cleared explicitly with `undefined` or `delete`. Deleting required fields is rejected. Invalid settings leave the applied configuration unchanged; tool initialization and availability have the fallback behavior described below.

The engine owns the supplied values: mutate the reactive config rather than the original input object. Retained nested config views continue to read current engine values. `document` assignments use document validation and replacement semantics instead of this settings merge; see Document background below. Document writes wait while a drawing, editing session, pointer gesture, or transaction is active, then apply when that interaction finishes.

## Viewport and navigation

`viewport.camera` uses CSS-pixel translation (`x`, `y`) and a positive zoom factor. Camera writes and zoom methods clamp zoom to `viewport.zoom.min` and `viewport.zoom.max`. `viewport.zoom.step` is the multiplier used by `zoomIn()` and `zoomOut()`.

| `viewport.wheel.mode` | Wheel behavior |
| --- | --- |
| `'pan'` | Pan normally; Ctrl/Cmd-wheel zooms. |
| `'zoom'` | Zoom around the pointer. |
| `'none'` | Ignore all wheel input, including trackpad pinch wheel events. |

`viewport.zoom.enabled = false` disables user zoom through wheels, touch pinches, and keyboard zoom shortcuts. `viewport.zoom.pinch.enabled` controls two-pointer pinch zoom and Ctrl/Cmd-wheel zoom, including browser trackpad pinch events; it cannot override a disabled zoom setting. The wheel mode still applies to wheel-delivered pinch events.

`viewport.pan.enabled = false` disables user panning, including hand-tool drags, Space/middle-button drags, wheel panning, and pinch translation. `viewport.pan.dragPan.enabled` controls drag panning without disabling wheel panning or pinch zoom. With panning disabled and pinch zoom enabled, a pinch can still zoom without translating its anchor. Disabling an active drag-pan or pinch-zoom interaction cancels that gesture.

These are user-interaction gates. Programmatic `canvas.config.viewport.camera` assignments, `zoomToPoint()`, `zoomIn()`, `zoomOut()`, `zoomToFit()`, `zoomToSelection()`, and `reset()` remain available, subject to the configured zoom bounds. `reset()` resets the camera, not the document or settings.

`viewport.rendering.pixelRatio` optionally overrides the owning window's device pixel ratio. Omit it initially, or clear an override with `undefined` or `delete`, to use automatic resolution; the actual backing resolution is limited for large canvases. `getState().viewport` reports the CSS width, CSS height, and actual pixel ratio. Device pixel ratio does not change document coordinates.

## Tools and shortcuts

Select a tool with `canvas.config.tools.activeTool`, or set it to `null` for no active tool. Each tool has its own `enabled` flag. Disabling a tool prevents choosing it through config or keyboard shortcuts; it does not hide existing shapes, remove them, or prevent an enabled Select tool from editing them. Explicit host shape APIs remain available.

The default active tool is Select. An invalid or disabled initial tool falls back to Select when Select is enabled, otherwise to `null`. Explicit initial `null` remains `null`. At runtime, assigning a disabled tool leaves the current tool unchanged, while an unsupported tool name fails validation. Disabling the current tool cancels its uncommitted action and falls back to Select or `null`; a valid explicit replacement in the same `tools` update becomes active instead. Completed Line segments remain saved. Re-enabling a tool does not automatically activate it.

With no active tool, pointer selection and tool editing are inactive. Navigation remains available through its own settings, and enabled tools can still be chosen. Escape cancels the current interaction and returns to Select if enabled, otherwise to `null`. Ordinary tool changes retain the editing-session commit/cancel behavior described below.

`shortcuts.enabled` controls canvas keyboard shortcuts. It does not disable pointer gestures or the native text and label inputs' Enter/Escape handling. Hosts should reflect `state.config.tools[tool].enabled` and `state.readOnly` in toolbars and allow `state.tool` to be `null`.

## History and limits

`history.enabled` defaults to `true`, with `history.limit: 100`. Setting `history.enabled = false` clears both undo and redo stacks. Document edits continue, but no history entries are recorded; undo/redo methods and their shortcuts have no effect. Re-enabling history starts a fresh history. A transaction that was active while history was disabled does not later become an undo entry. Reducing `history.limit` drops the oldest retained entries. Undo descriptions below assume history is enabled.

`limits.maxShapes`, `limits.maxPointsPerShape`, and `limits.maxTextLength` constrain document size, points per shape, and text/name length. Group count also uses `maxShapes`; group labels use `limits.maxTextLength`. Runtime reductions are rejected if they would exclude retained document/history/clipboard data or text currently being edited. The minimum text limit is 5, so the default shape name `Label` remains valid.

## Shape defaults

`shapes.stroke`, `shapes.fill`, and `shapes.text` supply defaults for new shapes. Changing them does not restyle existing shapes. A shape's persisted `style` still uses `stroke`, `strokeWidth`, `dash`, `fill`, `textColor`, `fontFamily`, `fontSize`, `fontWeight`, `textAlign`, and `lineHeight`; use the shape APIs to change those values on existing shapes. For example, `shapes.stroke.color` maps to a new shape's `style.stroke`, `shapes.text.align` maps to `style.textAlign`, and `shapes.text.color` maps to `style.textColor`. Text color is independent of stroke in painting, text editing, hit testing, export, clipboard, and history. Existing version 1 documents that omit `textColor` load it from their saved stroke to preserve their appearance; new serialized documents include it.

Color values can reference CSS custom properties, including inside color expressions such as `color-mix(in srgb, var(--accent) 10%, transparent)`. The engine preserves these strings in serialized documents and resolves them against the canvas element's computed style when rendering. Call `canvas.syncColors()` after changing the canvas theme; it redraws and refreshes color-dependent presentation without changing the document or undo history. Unresolved or invalid color references render transparently. Concrete colors remain unchanged.

Stroke dash accepts `'solid'`, `'dashed'`, or `'dotted'`; font weight accepts `'normal'` or `'bold'`; text alignment accepts `'left'`, `'center'`, or `'right'`. Native name and measurement annotations have their own configurable typography described below. Shape content font sizes remain document units; annotation font sizes are screen CSS pixels. `shapes.overlap`, `shapes.label`, `shapes.groupLabel`, `shapes.hover`, and `shapes.selected` control behavior or presentation rather than stored shape styles.

## Events and state

All optional consumer callbacks live under `events` and can be replaced or cleared reactively:

| Callback | Argument |
| --- | --- |
| `events.onChange` | Complete `CanvasState` snapshot. |
| `events.onError` | `{id, message, metadata}` error record. |
| `events.onShapeDoubleClick` | Shape ID for an eligible polygon/ellipse interior. |
| `events.onLabelDoubleClick` | Shape ID for its native name. |
| `events.onGroupLabelDoubleClick` | Group ID for its name. |
| `events.onLockDoubleClick` | Shape ID for its lock icon. |

Callbacks are exception-isolated. The label, group-label, and lock callbacks replace their corresponding native double-click actions; omit or clear them to use native behavior. Shape-interior dispatch and each native target's eligibility are described below.

`getState()`, `subscribe()`, and `events.onChange` expose current operational state, including shapes, named groups, selection, drafts, camera, and history availability. `state.config` contains the resolved nested settings without `document` or `events`; document data and operational fields remain available separately. Fields such as `state.tool`, `state.style`, `state.labelsEnabled`, `state.groupLabelsEnabled`, and `state.measurement` remain operational snapshot fields, not config assignment paths. `state.snapping` reports effective alignment snapping, including the parent gate; use `state.config.grid.snapping.enabled` and `state.config.alignment.snapping.enabled` for the independent settings. Persist document data using `getSerializedDocument()` and persist any application settings separately.

## Document background

The background belongs to `document.background`. Supply it in the initial document:

```ts
document: {
    version: 1,
    background: 'transparent',
    shapes: [],
    groups: [],
},
```

With no initial document, the engine creates an empty document with a white (`#ffffff`) background. Supplied documents require a valid CSS background color.

Assign `canvas.config.document.background = '#f8fafc'` to update the background without replacing shapes, groups, or selection. The change is undoable and redraws the canvas; assigning the existing value creates no history entry. Like other document configuration updates, it waits for active interactions or transactions to finish. Replacing `canvas.config.document` retains its whole-document behavior, including clearing selection and history.

State snapshots, document serialization, clipboard documents, undo/redo, and rendering read the document background. Image exports use it by default; an explicit `createImageExport({background: 'transparent'})` overrides only that export.

## Grid appearance

`grid.enabled` controls grid visibility and its nested snapping, and defaults to `false`. `grid.dot.color` defaults to `#94a3b866`; `grid.dot.size` is the square dot's side length in screen CSS pixels, defaulting to 1.5. It stays the same visible size at every zoom. A zero size draws no dots. Resolve application CSS tokens with `getComputedStyle()` before passing them to the engine.

Grid spacing remains `grid.size` in document units. Dots fade according to its screen spacing (`grid.size × viewport.camera.zoom`): full configured opacity at `grid.fade.start` (default 12 CSS pixels) or above, a linear fade down to `grid.fade.end` (default 4 CSS pixels), and no dots at or below the end. Both thresholds must be finite and nonnegative, with `start > end`. This multiplies the dot color's opacity and does not change snapping. To keep unusually dense custom settings bounded, the grid is omitted for a frame if its viewport would require more than 250,000 dots; snapping and saved geometry are unaffected. Grid appearance is viewport-only and is not included in document image exports.

## Grid snapping

When `grid.enabled` and `grid.snapping.enabled` are both true, drawing points, arrow endpoints (including Shift-constrained endpoints), freehand samples, dragged vertices, and polygon/path resize points use the document grid. Grid snapping takes priority over alignment guides and arrow attachment points. An arrow binds only when its attachment can respect the grid; following a transformed target snaps its changed endpoint and updates or detaches that binding. Turning either setting off disables grid snapping; alignment snapping can still operate independently. Zoom and modifiers do not bypass enabled grid snapping.

`alignment.enabled` and `alignment.snapping.enabled` must both be true for alignment snapping and its guides. Both default to `true`; the snapping distance defaults to 6 screen CSS pixels. Disabling the parent disables the pull and guides regardless of child settings, without resetting those settings or affecting grid snapping. `alignment.guide` controls color, screen-pixel width, dash (`solid`, `dashed`, or `dotted`), and pulse timing. Its defaults are `#e11d48`, width 1, dashed, and a 1000ms pulse with minimum opacity 0.75. When both snapping systems are enabled, grid translation applies first and alignment adjustments must remain grid-compatible. To disable both systems, set `grid.snapping.enabled` and `alignment.snapping.enabled` to `false`.

Mouse movement, arrow keys, duplicate, and paste share grid translation. Arrow keys move one grid interval; Shift moves ten. With grid snapping disabled they retain 1/10-document-unit movement. Holding keys retains the existing single undo transaction. Movable members share one translation, preserving groups and leaving locked members untouched. Bounds use actual path endpoints and polygon vertices, excluding decorative arrowheads. The default copy offset is the nearest positive whole-grid multiple to 20 document units; repeated pastes advance by that offset.

Translation aligns the moved selection's geometry bounds on the moved axes; it does not rewrite individual vertices or alter distances between selected shapes. Consequently, previously imported/off-grid geometry or a group containing incompatible offsets may retain those internal offsets. Changing grid settings, loading documents, undo/redo, and explicit host geometry APIs do not silently rewrite saved geometry. Text layout dimensions, curves between control points, arrowheads, and annotations are not grid vertices.

Rotation uses 90-degree increments while grid snapping is enabled, preserving the original geometry. A candidate whose pivot would leave control points off-grid is rejected, retaining the last valid preview and reporting `grid-constraint` on release. Resizing rejects constrained non-polygon geometry that cannot remain on-grid; polygon/path points use their validated snapped positions. With grid snapping disabled, rotation retains free angles and Shift's 15-degree increments.

Interactive edge insertion uses the nearest interior grid point that actually lies on the edge; if none exists, it reports `grid-constraint`. Interactive divisions must produce grid-aligned boundary intersections, otherwise the cut is rejected with the same error. These operations never bend an existing boundary merely to satisfy snapping. Closing a boundary through an existing line uses the exact intersection; if the resulting polygon or retained line endpoints would fall off-grid, the completing line is rejected with `grid-constraint`. Programmatic vertex insertion and `applyShapeSplit()` retain exact caller-supplied geometry.

## Interaction colors and handles

Configure selection colors and alignment guides independently:

```ts
alignment: {guide: {color: '#e11d48', width: 1, dash: 'dashed', pulse: {duration: 1000, minOpacity: 0.75}}},
selection: {
    marquee: '#2563eb18',
    outline: '#2563eb',
    handle: {fill: '#ffffff', border: '#2563eb', size: 6},
},
```

`selection.outline` controls selection and marquee outlines, selected vertices, and line previews. `selection.handle.fill` and `.border` control handle interiors and borders; `.size` is the handle's screen CSS-pixel diameter or side length. Picking scales with the configured size and retains a small pointer tolerance. `selection.marquee` fills the drag-selection rectangle. Guides use their own color, width, dash, and pulse. Shape strokes, measurement labels, and grid dots keep their separate settings.

Colors must be valid CSS colors. Field writes and nested partial updates redraw immediately while retaining omitted settings. Unknown properties, invalid values, and deletion of required fields are rejected. Selection handles, guides, and marquee are interaction overlays, excluded from document serialization and image exports.

## Hover and selected fills

Use `shapes.hover` and `shapes.selected` to change interactive fills without changing saved shape styles:

```ts
shapes: {
    hover: {fill: '#60a5fa33', pulse: {duration: 1000, minOpacity: 0.75}},
    selected: {fill: '#2563eb55', pulse: {duration: 1000, minOpacity: 0.75}},
},
```

Both fill overrides are omitted by default; the shape's own `style.fill` is then used. Selection takes precedence over hover. The fills apply to polygons (including creation presets), ellipses, and notes. Text, freehand, lines, and arrowheads retain their existing painting. Shape opacity still applies; outlines, labels, and text do not pulse.

Pulsing is always part of an active hover fill, selected fill, or alignment guide. Each has a `pulse.duration` in positive milliseconds and a `pulse.minOpacity` between 0 and 1, defaulting to 1000 and 0.75. There is no pulse enable flag. Reduced-motion preferences show full opacity. Frames are requested only for eligible visible fills or active guides; a minimum opacity of 1 is naturally constant. Destruction cancels the frame and removes listeners. Animation does not emit state notifications or create history entries.

Nested partial updates preserve sibling values, including writes such as `canvas.config.shapes.hover.pulse = {duration: 1500}`. Set an optional fill to `undefined` or delete it to restore the shape's original fill. Hover follows the Select-tool hit target and clears when the pointer leaves the canvas. These settings do not change hit testing: a transparent stored fill still requires painted geometry or a label to be hit. Interactive fills and pulses are excluded from serialization, clipboard data, undo history, and image exports.

## Polygon shapes

Rectangle, triangle, and diamond are creation presets, not separate stored geometry. Their tools and `addShape({type: "rectangle" | "triangle" | "diamond", ...})` produce ordinary `type: "polygon"` records. Existing documents and clipboard data containing these preset types are normalized on load, keeping their IDs, bounds, rotation, style, and data; subsequent serialization writes polygons with explicit vertices. All of them support the same vertex editing and division operations. Other shapes such as text, lines, and ellipses retain their existing types.

Use `type: "polygon"` with the existing shape bounds and local `points` array. Points are ordered vertices; the closing edge is implicit, so do not repeat the first point at the end. At least three distinct vertices must form a simple ring with nonzero area. Concave polygons are supported. Self-intersections, overlapping edges, nonadjacent touching edges, and holes are unsupported. Point pressure is retained by the document format but does not affect polygon rendering.

Polygons use the existing style, rotation, selection, transforms, clipboard, export, and version 1 serialization. Filled interiors, visible strokes, and native label text are selectable; a transparent interior does not become a filled hit target.

Hold Ctrl or Cmd while dragging a box resize handle to preserve the shape or selected collection's proportions from the start of the drag. Squares stay square and circles stay circular, subject to the grid constraints below; other shapes retain their existing aspect ratio. Corner handles keep the opposite corner anchored, including on rotated shapes. Side handles keep the opposite edge midpoint anchored and scale the perpendicular dimension around its center. Shift retains the same proportional behavior, and Alt combines with these modifiers to resize around the center. Modifier presses and releases update the preview even with a stationary pointer when shortcuts are enabled. Releasing Ctrl/Cmd returns to free resizing unless Shift remains held or a multi-selection contains a shape rotated by a nonmultiple of 90 degrees, which already requires proportional scaling. Line and arrow endpoint handles retain their existing directional behavior. The resize remains one undoable action and uses the normal overlap validation on completion.

When `grid.enabled` and `grid.snapping.enabled` are both true, box resizing snaps the dragged handle or edge in document coordinates, independent of zoom and where inside the handle it was grabbed. Ordinary corner handles snap to grid points. Side handles and proportional resizing snap along their constrained path to a grid-line crossing. Each resized polygon then snaps every vertex to its nearest document-grid point, including polygons within a group. The snapped result is previewed while dragging and committed on release as one undoable resize. Polygon IDs, rotation, and other properties are retained; snapping can slightly change angles, proportions, or an off-grid anchor, including with Ctrl/Cmd, Shift, or Alt resizing. If rounding would merge vertices, cross or overlap edges, collapse or reverse the polygon, or exceed geometry limits, the entire resize candidate is rejected and the last valid preview remains. Multi-selection resizing applies all selected candidates together, so a rejected polygon cannot leave part of the selection resized. Line, arrow, and stroke points also snap; other constrained geometry must pass the grid check described above. Disabling grid snapping removes its resizing constraints; alignment snapping remains independently controlled.

## Polygon and ellipse overlap

`shapes.overlap.enabled` defaults to `true`. Set it to `false` to prevent edits from introducing or increasing overlapping polygon or ellipse interiors:

```ts
shapes: {overlap: {enabled: false}},
```

The setting is reactive (`canvas.config.shapes.overlap.enabled = false`) and is not saved in the document. Shared edges, corner contact, and tangent ellipse boundaries are allowed. Checks cover polygon–polygon, ellipse–ellipse (including circles), and ellipse–polygon interiors using their actual rotated geometry, including concave polygons, containment, and transparent interiors. Hidden and locked polygons and ellipses still occupy their geometry. Lines and arrows can overlap these shapes and each other; text, notes, and strokes are also outside this rule. The Line tool retains its polygon division and boundary-completion behavior: resulting polygons must pass the same overlap guard.

Creation, movement, resizing, rotation, vertex edits, duplication, paste, and host shape mutations share the same guard. Grouped or batch changes are accepted or rejected together. Interactive polygon and ellipse previews can overlap other shapes freely; overlap is checked when the action completes. A valid pointer action commits as one undoable change. Releasing at an invalid position restores the action's starting geometry and reports one `events.onError` callback with ID `shape-overlap` and `metadata.shapeIds`. Moving through overlap and finishing in a valid position produces no overlap error. Cancelling a gesture restores its original state without an overlap error. A rejected Line segment leaves its start ready for another endpoint and retains all previously committed lines; rejected host operations return `false`. Rejections do not add history or clear redo. Other geometry validation and snapping constraints retain their existing behavior.

Held arrow keys preview movement in the same way and validate when the last arrow key is released, focus leaves the canvas, or another action finishes the keyboard transaction. Escape restores the starting document. Vertex drags validate on release; a rejected drag restores its own starting geometry while retaining earlier valid edits in the vertex session. Accepted vertex edits still share the session's single undo entry.

While overlap validation is deferred, `CanvasState.shapes`, `getShape()`, serialization, clipboard copies, and image exports retain the pre-action shapes. The canvas and interaction bounds show the attempted placement. This keeps unvalidated geometry out of persistence through `events.onChange`; accepted geometry is published on completion. Host document mutations return `false` while an unvalidated keyboard preview is active.

Existing overlapping documents remain loadable, and changing this setting does not move existing shapes. An edit may retain or reduce each existing pair's intersection area but may not increase it or overlap a new polygon or ellipse. Pointer and keyboard edits compare against their transaction's starting geometry; other mutations compare against the current document. Splitting a polygon carries its existing overlap allowance into the two exact subdivisions. Whole-document replacement and undo/redo restore their supplied or recorded state without overlap enforcement.

Polygon pairs retain vertical-span area integration. Ellipse pairs and ellipse–polygon pairs integrate their actual boundary arcs and straight segments; they do not use the drawing/annotation polygon approximation. Ellipse intersections use bounded root isolation, and concave polygon intersections can contain multiple separate regions. Bounds discard distant pairs; geometry and pair areas are cached. Numeric tolerance handles floating-point boundary contact and negligible area changes. A shared per-change calculation budget bounds intersection and containment work: the change is rejected with `overlap-check-limit` when its area cannot be determined within that budget. Simplify the involved shapes to proceed. As with polygon checks, extremely small overlaps within the numeric tolerance are treated as contact.

With overlap disabled, paste and duplicate try their requested/default position first, then search nearby positions by translating the entire copied set together. Search spacing follows the set's bounds, rounded up to whole grid intervals when grid snapping is enabled (20-document-unit intervals otherwise). The search checks at most 256 positions within eight rings and shares one overlap-calculation budget. It preserves relative positions, groups, and internal arrow bindings, and uses the same polygon and ellipse collision rules, including hidden/locked shapes and allowed boundary contact. A bounded search can miss other free positions: exhaustion reports `copy-placement-unavailable`, while computational exhaustion reports `overlap-check-limit`. Polygons or ellipses that already overlap within the copied set report `shape-overlap`, since translation cannot separate them. A failed search changes neither selection nor history. With overlap enabled, paste and duplicate retain their requested/default offsets without searching.

## Drawing and vertex editing

Hold either Ctrl or Cmd while creating a rectangle, ellipse, diamond, or triangle to draw a square, true circle, regular diamond (equal diagonals and sides), or equilateral triangle respectively. With grid snapping enabled, triangles approximate equilateral geometry while keeping every vertex on-grid. The preview responds to modifier presses/releases during a drag, including while the pointer is stationary. The same constraint applies to click-created defaults. Releasing the modifier restores the unconstrained drag; Shift alone retains its existing behavior, and Ctrl/Cmd takes precedence when combined with Shift. Completion keeps the current tool active and creates one undoable change. These are creation constraints, not permanent restrictions on later edits.

With grid snapping enabled, constrained squares and circles use whole-grid sizes; diamonds and triangles use even-grid widths so their midpoint vertices remain on-grid. Unsnapped equilateral triangles use `height = width × √3 / 2`. **A nondegenerate equilateral triangle cannot have all three vertices on a square grid.** Grid snapping therefore remains authoritative: for the snapped base width, the triangle chooses the neighboring grid height whose equal sides are closest in length to its base, with a minimum height of one grid interval. Coarse grids can produce a visibly imperfect equilateral approximation. Turning either `grid.enabled` or `grid.snapping.enabled` off allows the exact equilateral constraint; the modifier never bypasses snapping.

Set `canvas.config.tools.activeTool = "line"` or use the `L` shortcut. Click or tap the start, then click each connected endpoint. Every completed open segment immediately becomes an ordinary saved `line` shape and creates one undo entry. A closing or dividing segment commits its resulting polygons in that same single action. Moving the pointer previews only the next segment; releasing the pointer never completes it. There is no Enter or double-click completion step, separate `polygon` tool, or `G` drawing shortcut. The Line tool continues from each accepted endpoint until a boundary closes, a polygon is divided, or the pending interaction is cancelled.

When a new segment closes one or more simple boundaries, those bounded faces automatically become `polygon` shapes in that segment's same undo operation. Closure uses connected saved lines and existing polygon boundaries, including exact crossings through edge interiors; it does not depend on the order in which earlier lines were drawn. A neighboring polygon's boundary can supply a shared edge without changing that polygon. Retracing an existing line or polygon edge is allowed; connected topology shares coincident edges when identifying completed boundaries. Locked or grouped polygons can supply unchanged shared boundaries. A closure that would consume a locked or grouped line reports `line-target-unavailable`; unlock or ungroup those lines first.

Only the line portions used by new polygon boundaries are consumed. Preceding tails and overshoots remain as saved lines. Consumed line records are removed; retained portions receive fresh IDs, preserve the source line's style, label, text, data, visibility and rotation, and remain independent shapes. New polygons receive fresh IDs, the current drawing style, the default `Label`, and no group or application data. Opaque data on consumed lines is not combined into polygon data. Arrows bound to removed lines detach without moving their endpoints. Undo restores the exact previous records, bindings and selection; redo restores the same generated IDs. Applications that attach identities to line data must reconcile replacements through ordinary change notifications.

With history enabled, Ctrl/Cmd+Z, Backspace in Line, or `applyUndo()` undoes the latest document action even while the next segment is previewing. Undoing a closing segment removes its resulting polygons and restores the previously saved open lines; undoing a dividing segment restores the original polygon. Redo works through the regular document history. While Line is active, history also restores the pending start so drawing can continue from the removed segment's start. When there is no document undo entry, undo merely discards the pending start. A successfully closed boundary or division clears that pending start and leaves Line active for a new sequence. Escape returns to Select if enabled (otherwise `null`) and discards only the pending segment; tool changes, cancellation, pinch navigation, window focus loss and read-only activation likewise retain every completed line.

Unclosed saved lines participate in normal selection, grouping, locking, transforms, clipboard, serialization, image exports and history. Existing saved `line` shapes and `addShape({type: "line", ...})` use the same representation; host creation does not itself run automatic closure. No new document version or hidden topology records are needed. The only transient state is `CanvasState.lineDraft: {start, preview} | null`, with document-coordinate points and interaction `line-drawing`. Host document mutations remain blocked while this pending segment is active, as with the Arrow draft. There is no `polygonDraft` or `polygon-drawing` state.

Completion validates the entire result before publishing any geometry. Repeated endpoints, invalid divisions, off-grid intersections, polygon overlap, locked/grouped line consumption, and shape/point limits retain the pending start and preserve history and redo. Open lines can pass through occupied polygon or ellipse interiors regardless of `shapes.overlap.enabled`; a valid polygon split uses its existing overlap allowance. With overlap disabled, a closure enclosing or intersecting an occupied polygon or ellipse is rejected by the normal overlap guard. Segments that do not form a valid cut can remain independent lines over polygon interiors; existing polygon boundaries are never reused to create duplicate interior polygons. Connected geometry calculations have a shared bounded work budget and report `line-check-limit` when exceeded; very large connected drawings can be rejected without any partial change. Without grid snapping, nearby visible line/polygon vertices and edges supply endpoint snapping when both `alignment.enabled` and `alignment.snapping.enabled` are true; this nearby search examines at most 20,000 points. Grid snapping remains authoritative.

Every tool stays active after completing its action, including arrows, creation presets, ellipses, freehand, text, and notes. Completing or committing a drawing never switches to Select. Choose another enabled tool explicitly or press Escape to return to Select if enabled, otherwise `null`; enabling read-only enforces its tool restrictions.

Arrow (`A`) uses two clicks or taps: place the start, release, move to preview, then click the endpoint. Holding the pointer is unnecessary, and releasing it never completes the arrow. Each completed arrow is one undoable change; Arrow stays active for the next one. Grid snapping, Shift's 45-degree direction constraint, and endpoint bindings remain available (Alt disables binding for the endpoint being placed). The live preview includes its measurement when measurement labels are enabled.

An unfinished arrow lives only in `CanvasState.arrowDraft`, with interaction `arrow-drawing`; it is excluded from saved shapes, serialization, hit queries, and image exports. With history enabled, Ctrl/Cmd+Z, Backspace, or `applyUndo()` discards that start without undoing document content; draft redo is unsupported. Escape discards it and returns to Select if enabled, otherwise `null`. Changing tools, pointer cancellation, starting a two-finger pinch, window focus loss, or enabling read-only also discards it. A repeated endpoint reports `invalid-arrow` and keeps the start ready for another click. Geometry and shape limits likewise leave the document unchanged. Document mutations are blocked while the draft is active, as with a pending Line segment.

Drawing tools leave new shapes unselected, including arrows, creation presets, ellipses, and freehand strokes. New text and notes still open their editor; committing that initial edit clears their temporary selection and leaves the Text or Note tool ready for another placement. Editing existing text and dividing existing polygons retain their selection behavior.

Double-click a polygon edge or vertex, or press Enter with one polygon selected, to edit its vertices. Double-clicking its interior does not enter vertex editing. The engine displays circular vertex handles. Drag a handle to move it. Double-click an edge to insert a vertex at the closest point on that edge. Click a vertex and press Delete or Backspace to remove it. Removing a vertex must leave at least three vertices and a valid ring. Invalid drags retain the last valid geometry. Grid snapping applies to placed or dragged points. Edge insertion stays on the chosen edge.

Enter commits the vertex editing session as one undo entry. Escape cancels the entire session. Clicking elsewhere or changing tools commits valid changes before continuing. Pointer cancellation, loss of window focus, or enabling read-only cancels the active session.

The public editing methods are:

- `startVertexEditing(id)`: enter interactive vertex editing.
- `applyVertexChanges()`: commit and leave the session.
- `resetVertexEditing()`: cancel and restore the pre-session document and selection.
- `addPolygonVertex(id, edgeIndex, point?)`: insert after the indexed edge's start vertex. An omitted point uses the edge midpoint. A supplied point is in document coordinates and must produce a valid polygon.
- `removePolygonVertex(id, vertexIndex)`: remove one vertex if the remaining polygon is valid.

Insertion and removal outside a session each create one undo entry, or join an existing caller-owned transaction. Within a vertex editing session they join that session's undo entry. `setShape()` remains available for replacing a polygon's local points and bounds directly.

`CanvasState` exposes `lineDraft`, `arrowDraft`, `vertexEditingId`, `selectedVertexIndex`, and the current interaction. The Line draft contains only its pending `start` and `preview` in document coordinates; the arrow draft uses the normal shape bounds and local points.

## Shape interior double-clicks

Set `events.onShapeDoubleClick` to receive the ID of a polygon or ellipse double-clicked inside its geometry in Select mode. The callback receives only that string; retrieve the current shape through `getShape(id)`:

```ts
canvas.config.events.onShapeDoubleClick = function (id) {
    const shape = canvas.getShape(id);
    // Use the shape in the application's own interaction.
};
```

The callback is also accepted in the initial `config.events`, can be replaced at runtime, and can be disabled by assigning `undefined`. It follows the engine's callback validation and exception isolation. It works for locked shapes and in read-only mode, and does not itself change the document, enter editing, or add history. The preceding clicks retain ordinary selection behavior.

Picking uses the same topmost visible target as `getShapeAtPoint()`, including its label priority and painted-geometry rules. Overlapping shapes do not emit multiple callbacks or click through a noneligible target. Transparent unpainted interiors remain unpickable. Native name text, group name text, and lock icons have their own double-click behavior and do not emit this callback. Polygon edges retain their 6-CSS-pixel tolerance; vertex tolerance follows the configured handle radius plus 5 CSS pixels and take priority over interior dispatch. Ellipses require a point strictly inside their rotated ellipse. Visible labels and lock icons take priority over geometry, with independent native actions and optional overrides described below.

Lines, arrows, strokes, text, and notes do not emit this callback. Text and notes retain their existing double-click editing in writable mode. Other tools and active pointer gestures do not dispatch it.

## Selectable read-only mode

Set `canvas.config.readOnly = true` to prevent user edits. Selection, Shift/Ctrl/Cmd-click, and marquee selection remain available with an enabled, active Select tool; copy, hit queries, and export remain available, and navigation follows its own settings. Edit handles and editing keyboard/clipboard paths are disabled. Enabling read-only cancels the current uncommitted edit while preserving completed Line segments. An enabled active Select or Hand tool remains active; an editing tool falls back to Select when enabled, otherwise `null`. An explicitly inactive tool remains `null`. Only enabled Select and Hand tools, or `null`, can be assigned while read-only is enabled. Disabling the mode does not restore a previous editing tool.

Shift, Ctrl, and Cmd are interchangeable selection modifiers: click an unselected shape to add it, or a selected shape to remove it. Only the clicked shape toggles, including when it belongs to a group. This includes labels, lock icons, locked shapes, and read-only selection. Holding any of these modifiers when starting a marquee preserves the existing selection and adds its hits; an empty modified click preserves the selection. These aliases apply only to selection; Shift's drawing and transform constraints retain their existing behavior.

Read-only governs user interactions and interactive editing entry points. Explicit host methods such as `addShape()`, `setShape()`, `removeShapes()`, `applyShapeSplit()`, vertex insertion/removal, undo/redo, and `config.document` remain available for programmatic updates. This setting is not an authorization boundary; applications retain responsibility for authorization and persistence.

## Locked shapes

`shapes.lock.enabled` controls the capability to lock or unlock shapes. It defaults to `true`. Turning it off blocks lock-state changes through shape update APIs and native icon interactions, and hides the icon under its parent gate. Existing `shape.locked` values are never reset: locked shapes remain protected. Re-enabling the capability restores normal locking and unlocking. `shapes.lock.icon.enabled` independently controls icon visibility while the capability is enabled; hiding it removes its layout space and all icon hit targets. Icon visibility is independent of native name visibility: a disabled name leaves an icon-only first row when locking and its icon are enabled. The icon retains the shape stroke color; a transparent stroke draws no icon. Configuration changes do not add history or change saved shapes. Document import and history restoration preserve their stored lock states.

Locked shapes remain discoverable through `getShapeAtPoint()` and `getShapesInBounds()` under the usual visibility and painted-geometry rules. They support click, Shift/Ctrl/Cmd-click, marquee, select-all, and programmatic selection independently of group membership. Point queries return the topmost hit, including a locked shape; they do not click through it. Applications can use that ID for their own context menu and, while the lock capability is enabled, unlock it with `canvas.setShape(id, {locked: false})`.

Clicking a locked shape selects it without starting a drag. Locked shapes have no edit handles and cannot be moved, resized, rotated, edited, erased, deleted, split, restyled, or regrouped. Unlocking must be a separate update before other shape changes. A selection containing locked shapes hides resize/rotation handles and cannot be grouped; movement started on an unlocked member and other selection edits affect only unlocked members. An unselected locked member does not prevent another member of its group from being moved, resized, or edited.

Clipboard copy includes locked shapes, and paste creates new unlocked copies without changing the originals. The duplicate-selection action skips locked shapes. Locked arrows keep their geometry when bound targets move; their bindings remain and resume following targets after unlocking. Removing a bound target only clears its obsolete binding, leaving the locked arrow in place.

Locking protects editing operations, not document ownership: undo/redo and whole-document replacement can restore a different lock state or geometry. Read-only mode retains these selection capabilities while continuing to block interactive edits.

## Dividing polygons

Activate the Line tool, then complete a segment through a polygon interior from one boundary or outside point to another. A valid cut automatically identifies the crossed visible polygon and divides it immediately; prior selection is not required. A single selected eligible polygon takes precedence when the segment makes a valid cut through it. If several eligible polygons can be divided and none is explicitly selected, the segment remains an open line; select the intended polygon to divide it. The two resulting polygons are independently selectable, and Line remains active. With grid snapping enabled, clicks and resulting intersections must lie on grid points. With grid snapping off and both `alignment.enabled` and `alignment.snapping.enabled` true, nearby boundary picking targets diagonal edges exactly. The pointer preview uses the same snapped point as the committed click. Segments that are not valid cuts, or cross hidden, locked, or grouped polygons, can remain ordinary lines over those shapes. Ordinary lines can also build a neighboring boundary. This is one straight division at a time; a bent multi-segment divider is not supported. The division uses the interior chord; portions of its defining segment outside the divided polygon are not added as lines.

The Line tool is the interactive division tool; there is no separate `split` tool or `S` shortcut. Automatic division requires a visible, unlocked, ungrouped polygon and a valid cut; an ineligible or ambiguous target does not prevent drawing an open line. Once an eligible division is chosen, grid, geometry, overlap, and document limits still reject an invalid resulting change through `events.onError`, preserving the pending start and the document. Explicit `applyShapeSplit()` calls retain their target and cut validation errors.

The programmatic API is `applyShapeSplit(id, start, end)`, with endpoints in document coordinates. It returns `[firstId, secondId]` on success and `false` when the cut cannot be applied. Malformed arguments follow the engine's existing validation-error contract.

A cut must meet the boundary exactly twice and have its interior chord inside the source polygon. Endpoints may lie on or outside the boundary, but not strictly inside. Concave polygons are supported when the cut produces two connected polygons. Cuts through more than two boundary crossings, tangential touches, boundary overlap, incomplete cuts, and degenerate or numerically ambiguous results are rejected. A clean transverse crossing through a vertex is supported. Ellipses, text, notes, strokes, arrows, lines, and grouped shapes are unsupported targets. Ungroup before splitting a grouped shape.

Both results are polygons with fresh IDs, placed together at the original z-order position and selected without a group. Source rotation and world geometry are preserved. Style, text, label, opacity, visibility, and opaque `data` are copied into each result. **Copying data can duplicate application-level identity fields.** The engine does not interpret or remap these fields; callers must use the returned IDs or ordinary change notifications to reconcile their own records.

Arrows bound to the removed source detach while retaining endpoint positions. Undo restores the original source ID, shape type, data, bindings, and selection; redo restores the same generated result IDs. Source removal, both insertions, selection, and binding cleanup form one atomic undo operation. Programmatic splitting may join a caller-owned transaction. Shape and point limits are checked before any replacement.

## Selection and named groups

Groups organize shapes through `groupId` and named `CanvasGroup` records. Membership does not expand selection. Clicking an unselected member selects that shape; Shift/Ctrl/Cmd-click toggles only that member, and marquee selection includes only its hits. `setSelection(ids)` selects only the supplied existing, visible IDs, deduplicated and ordered by document stacking order. `selectAll()` selects all visible shapes. Clicking an already selected shape retains the current multi-selection so it can be dragged together.

Movement, resizing, rotation, vertex/text editing, locking, and deletion operate on the selected or explicitly targeted shapes under their usual lock rules. Moving or editing an individual member retains its membership without transforming unselected siblings merely because they share a group; existing arrow bindings still follow their targets. Multiple selected unlocked shapes move together, whether they share a group or not. Document changes and undo/redo preserve the actual selection instead of adding other group members.

Consumers can explicitly select an entire group using its state record:

```ts
const group = canvas.getState().groups.find(group => group.id === groupId);
if (group) canvas.setSelection(group.shapeIds);
```

`createGroup()`, `renameGroup()`, `setGroupShapes()`, `addShapesToGroup()`, and `removeShapesFromGroup()` manage named membership. `setSelectionGroup()` creates a group from the current selection; `clearSelectionGroup()` removes only selected unlocked members from their groups. Deleting members updates their group's `shapeIds` and retains empty groups for reuse. `removeGroup()` removes the group and clears membership without deleting its shapes, subject to the existing lock rules.

Copy and duplicate use only the selected shapes. Their copies receive fresh shape and group IDs while retaining the source group names; copying part of a group creates a new group containing only those copied members. Clipboard binding remapping, overlap checks, and undo remain unchanged. Explicit alignment and distribution retain their existing behavior of treating selected members of the same group as one layout unit; they do not add unselected members. Polygon splitting and line-boundary consumption retain the grouped-target restrictions documented above.


## Merging polygons

Call `canvas.applyShapeMerge(ids)` with at least two distinct existing polygon IDs. It returns the new ID or `false`. Select the desired shapes and pass `canvas.getState().selectedIds` to merge a selection. The application owns the menu; failures use the existing engine `events.onError` callback, so callers should not display a second error for a `false` return.

Inputs must have nonoverlapping interiors and connect through shared edges into exactly one simple outline. Partial shared edges and opposite vertex ordering are supported, including rotated and concave polygons. The engine nodes edges at existing vertices, removes shared segments and redundant collinear boundary vertices, and requires a single nonbranching boundary. Disconnected selections, point-only contact, holes, self-contact, overlapping inputs, and unsupported shape types are rejected without changing selection, geometry, undo, or redo. Geometry comparisons use the engine's floating-point tolerance. A bounded calculation budget rejects unusually complex selections with `merge-check-limit`; even otherwise valid polygons can exceed this budget. The merged result must also satisfy the configured vertex limit and document geometry limits.

Every source must be unlocked. Grouped shapes are allowed: only the supplied IDs are replaced, existing groups and unmerged members remain, and empty groups remain available for reuse. Ordinary selection contains only the selected members. The result has a fresh ID, `label: "Label"`, no group, `data: null`, empty text, no bindings, default visibility/opacity/locking, zero rotation, and the current drawing defaults from `canvas.config.shapes`. No source properties are inherited. Geometry is expressed as document-aligned bounds and local polygon points. The result occupies the highest removed source's stacking position and becomes the sole selected shape.

With grid snapping enabled, every resulting outline vertex must already lie on the grid. Merge does not move or bend boundaries to satisfy snapping; off-grid results report `grid-constraint`. With overlap disabled, the usual guard compares the result against other polygons and ellipses, including hidden and locked shapes. Existing overlap allowances from the nonoverlapping sources are added, allowing an unchanged union while still preventing new or increased overlap.

Source removal, result insertion, selection, and detachment of arrows bound to removed IDs form one atomic undo operation. Arrows retain endpoint positions; undo restores all original IDs, properties, memberships, bindings, and selection, and redo uses the same merged ID. A programmatic merge can join a caller-owned transaction. Finish active drawing, editing, pointer, or keyboard interactions first. As with other explicit host document methods, this API is available in read-only mode; application authorization remains the caller's responsibility.

## Native shape labels

Every shape has a required, nonblank `label` string, separate from its `text` content and unique `id`. New shapes default to `'Label'` when no label is supplied. Set it at creation or update it through the regular shape API:

```ts
canvas.setShape(id, {label: 'Class A-2'});
```

Two settings independently control label visibility. Both default to `true`:

```ts
shapes: {
    label: {enabled: true},
    groupLabel: {enabled: true},
},
```

`shapes.label.enabled` controls native shape names; lock icons have their own `shapes.lock` gates. `shapes.groupLabel.enabled` controls group names on each member shape. Each row has its own `text.fontFamily`, `fontWeight`, `fontSize`, `color`, and `lineHeight`. Defaults are monospace, normal, 12 screen CSS pixels, `#1f2937`, and 1.25. With both enabled, the group row appears centered below the name with a 2px gap between their line boxes; its position adjusts to each row’s typography. Both inherit shape opacity. With names and lock icons both hidden, grouped shapes show their group name at the normal label position with no empty first row. An enabled lock icon can occupy the first row independently of either name setting. Ungrouped shapes have no group label. Turning both name settings off hides their text; eligible lock icons, shape text content, and measurement labels remain controlled separately.

Assign `canvas.config.shapes.label.enabled` or `canvas.config.shapes.groupLabel.enabled` to redraw immediately. Their operational snapshot fields remain `state.labelsEnabled` and `state.groupLabelsEnabled`; the nested settings are also available through `state.config.shapes`. Only visible rows occupy annotation space, contribute to label hit targets and export bounds, or appear in image exports. Hidden lock icons cannot be clicked or double-clicked. Visible group names select their owning shape without selecting its other group members. All visible text rows and icons retain their screen size while zooming; exports render the enabled rows at their base document size. Renames, membership changes, and visibility toggles update the label layout and its caches.

These are presentation settings: toggling them creates no undo entry and does not change saved names, group memberships, clipboard data, or document serialization. Invalid nonboolean values are rejected at initialization and on reactive assignment. Persist the settings separately if the application needs to restore visibility preferences.

Empty or whitespace-only labels are rejected by creation and update APIs. Labels are included in `getShape()`, state snapshots, serialized documents, clipboard copies, undo/redo, and duplicated or divided shapes. Existing version 1 documents with missing, empty, or whitespace-only labels load with `label: 'Label'`; meaningful labels are preserved. New exports always include the field. `CanvasDocumentInput` accepts these older documents, while `CanvasSerializedDocument` describes normalized output. Labels need not be unique. They use the existing `limits.maxTextLength` limit (minimum 5 to accommodate `'Label'`) and locking rules. The engine owns the native in-place label input, persisted value, and canvas rendering. Applications can override the double-click interaction and provide their own editing UI.

The engine draws one horizontal line using the configured label typography and color, with no background and the shape's opacity. A 14px [Lucide lock](https://lucide.dev/icons/lock) or [lock-open](https://lucide.dev/icons/lock-open) icon precedes it with a 4px gap, reflecting `shape.locked`. The raw SVG paths are rendered directly on the canvas without runtime asset loading. Icon and text are centered together. Whitespace is collapsed for display without changing the stored string. Polygon labels use the area center; if that point falls outside a concave polygon, an interior position is used instead. Lines use their midpoint; arrow labels sit beside their midpoint, perpendicular to the arrow, with enough clearance for the entire icon/text box and a 6px gap from their line and arrowhead. They prefer the upper side, or the left side for vertical arrows, independently of endpoint order. Other shapes use their center. These are preferred positions: the shared annotation layout may move a label nearby to avoid other labels, measurements, and drawn edges. Labels retain their screen size during zooming and follow movement, rotation, and resizing while remaining horizontal. Long labels may extend beyond the shape; they are not clipped, wrapped, or fitted automatically.

In Select mode, clicking the visible label text or its lock icon selects its owning shape, including transparent polygon interiors and locked shapes. Clicking the icon does not start a drag; double-clicking the icon toggles that shape's lock state as one undoable change through the usual change notifications. Both clicks must begin on the same icon in Select mode. It does not toggle other selected or grouped shapes. Double-clicking native name text opens an engine-owned single-line input at that label. Double-clicking group name text edits the shared group name at the clicked member, with the typed preview appearing on every visible member simultaneously. These text targets take priority over the geometry underneath, including polygon edges and vertices; shape-interior callbacks and text/note content editing remain separate. Icon picking follows its constant screen size and actual placed position. Labels render above shape geometry; overlapping label hits follow the topmost shape's label, then picking falls back to geometry. Read-only mode allows selection but prevents native label edits and the lock toggle; other tools do not intercept these double-click actions. Label hit testing and rendering respect shape order, visibility, and opacity. A transparent label color hides its text; a transparent group-label color hides its row. The lock icon remains independently controlled and uses the shape stroke color. Name and measurement text colors do not depend on the shape stroke. Labels do not change polygon geometry, overlap checks, snapping, or selection handles. Image exports include labels, icons, and enabled completed-edge measurements at their configured base sizes (14 units for the lock icon), scaled by the export's `scale`, independently of the current zoom. Exports use the same placement algorithm with a fresh layout at zoom 1, so they are not screenshots of the current viewport. Automatic export bounds include all drawn annotations; explicit bounds can crop them. Unfinished drafts remain excluded.

Enter confirms a nonblank label within `limits.maxTextLength` as one undoable change. Blank input remains open and is marked invalid. Escape or blur cancels and restores the original display on every affected member; switching tools, hiding the edited row, enabling read-only mode, or destroying the engine also discards the draft. Camera changes, zoom, resize, and scrolling reposition the input using the current annotation layout and viewport clipping. Native editing cannot start from a locked shape; renaming a group from an unlocked member updates its shared name for all members, including locked siblings.

Drafts are presentation-only: `getShape()`, state notifications, serialized documents, clipboard data, and image exports retain the saved names until Enter. Typing does not emit saved changes or add history. Host shape/group mutations, undo/redo, and document replacement are blocked while the label input is active; finish or cancel the edit first. `resetInteraction()` also cancels it.

Each double-click action has an independent optional override:

```ts
events: {
    onLabelDoubleClick: function (shapeId) { /* Open application shape-name UI. */ },
    onGroupLabelDoubleClick: function (groupId) { /* Open application group-name UI. */ },
    onLockDoubleClick: function (shapeId) { /* Handle the lock action. */ },
},
```

A supplied callback completely replaces that target's native behavior, including when the callback returns or throws. Callbacks receive only the corresponding ID, follow the normal callback exception isolation, and work for locked shapes and in read-only mode. Lock callbacks require the locking capability and icon to be enabled, with both clicks beginning on the same visible icon. Initial `events` configuration and reactive assignments accept a function or `undefined`; for example, `canvas.config.events.onLabelDoubleClick = undefined` restores native shape-name editing. Deleting an override also restores native behavior. Partial `events` updates preserve other callbacks. Other overrides and `events.onShapeDoubleClick` remain independent. Ordinary click selection still happens before double-click dispatch.

## Measurements

`measurements` configures distance calibration and annotation visibility separately from shape geometry. `measurements.enabled` defaults to `false` and controls only the visible annotations. Calculations remain available. Setting only `measurements: {enabled: true}` uses metric meters, one meter per grid space, and automatic display units. For a different scale:

```ts
measurements: {
    enabled: true,
    system: 'metric',
    baseUnit: 'm',
    unitsPerGridSpace: 0.1,
    display: 'auto',
},
```

One `grid.size` interval then represents 0.1 meters. Length is Euclidean document distance divided by `grid.size`, multiplied by `measurements.unitsPerGridSpace`; camera zoom and grid visibility never change the measured length. These are calibrated approximations, not surveyed dimensions. The app chooses presets/custom values and owns any settings UI.

Supported units are metric `mm`, `cm`, `m`, `km`, and imperial `in`, `ft`, `yd`, `mi`. Base and explicit display units must belong to the chosen system. `unitsPerGridSpace` must be finite and between `1e-12` and `1e12`. `display: 'auto'` chooses the largest supported unit with a value of at least one (or the smallest unit for smaller lengths). A specific display unit fixes formatting. `precision` is a nonnegative safe integer, defaulting to 2. Formatted text rounds to that many decimal places and trims unnecessary trailing zeros; precision 0 produces whole numbers without a decimal separator. Small values round normally, without switching to scientific notation. Numeric results remain unrounded.

`canvas.measureDistance(start, end, unit?)` measures document-coordinate points and returns `{value, unit, text}`. `canvas.formatMeasurement(value, unit?)` converts a length supplied in the configured base unit. Both work with `measurements.enabled: false`; valid calls return `null` after the engine is destroyed. For example, with meters as the base, `formatMeasurement(2530, 'km')` returns a value of 2.53. These helpers let application summaries use different units from edge labels. They measure lengths, not areas or volumes. Invalid numeric input and incompatible units fail validation.

When enabled, labels show during polygon/Line/Arrow creation and on polygon, line, and arrow edges, including during edits. Rectangle, diamond, and triangle presets use polygon edges. Labels use `measurements.text.fontFamily`, `.fontSize`, and `.color` (defaults: monospace, 12 screen CSS pixels, and `#1f2937`), with no background and the shape's opacity. Draft previews use the same measurement text settings. Closed-edge labels prefer the outside edge midpoint according to ring winding; open-edge labels prefer one consistent side. Shared annotation placement can move them nearby. Labels retain their screen size while zooming. Completed measurements are omitted when their edge's screen length is shorter than the measured text box, or when no clear nearby placement is found. Draft lengths remain visible using the least-overlap fallback. At most 500 measurement candidates near the viewport are considered per layout, with active previews first; exports apply that same cap over the whole document at zoom 1. Measurements are visual annotations, not selectable shapes or hover-only tooltips, and enabled completed measurements are included in image exports. Disabling measurements also omits their labels and connectors from exports.

Each displayed measurement connects to its measured edge midpoint with a solid 1px line that stops at the label box. The connector follows the final collision-adjusted label position and retains its screen width while zooming. Straight runs merged into one measurement use the entire run's midpoint. Connectors inherit the shape's stroke color and opacity; optionally set `measurements.connector` to a valid CSS color to override their color without changing the text or shape. This field is reactive. Omission at initialization uses the stroke color; an explicit `undefined` or deletion restores that default after an override. Omission from a partial update retains the current override. Hidden or omitted measurements have no connectors. Connectors appear in exports, do not affect label placement, and are not routed around other geometry or annotations.

Update compatible system and unit fields together; other measurement settings are preserved:

```ts
canvas.config.measurements = {system: 'imperial', baseUnit: 'ft', display: 'ft'};
canvas.config.measurements.enabled = false;
```

Changing calibration, display units, precision, typography, or `grid.size` recalculates measurements without moving shapes or adding history. **Persist measurement configuration and `grid.size` alongside the serialized document** if the scale must survive reloads. The serialized document contains `version`, `background`, `shapes`, and `groups`; it does not contain these settings.

## Shared annotation placement

Shape names and their lock icons reserve space first, followed by active drawing measurements and then completed-edge measurements. One layout supplies painting, label/icon picking, viewport culling, and export bounds. The engine checks each annotation's full box with a 4px clearance against other annotations and drawn boundaries (including arrowheads and draft lines). Shape interiors remain available for names, draft measurements, and open-edge measurements. Completed polygon measurements also avoid other visible polygons' interiors, including polygons with transparent fills. Shape geometry, persisted data, selection bounds, and measurements themselves are never moved or changed.

Placement checks the preferred anchor and 24 nearby alternatives, plus the previous offset when available. Search distances are bounded: up to 80px across the preferred direction and up to 160px along it. Polygon labels prefer their interior bounds. A completed polygon measurement first tries the inward midpoint and nearby alternatives wholly inside its own polygon when its preferred outward box lacks clearance from another polygon, including across a narrow gap. An opposite-facing parallel shared boundary also triggers this inward preference: partial shared edges count, corner contact alone does not, and adjacency allows touching boundary strokes plus 1 CSS pixel of tolerance. Internal candidates must clear names, other measurements, and all drawn boundaries; if none fits, the ordinary outward search applies while still excluding other polygons' interiors. Clear outside space retains the ordinary outward preference. The rule uses actual rotated polygon points and boundary checks for concave shapes, and does not change draft or open-edge preferences. Names are never hidden because of crowding: if every candidate intersects something, the lowest-overlap candidate wins. Measurements yield to names. This is a local layout heuristic, not a guarantee that all possible documents have a collision-free arrangement; tiny, crowded, or very long labels can still overlap, and a polygon label may move outside its polygon when necessary.

Positions use screen-sized offsets from the associated geometry. Panning alone does not relocate shape labels. Zooming can move them relative to the shape because text stays the same pixel size. When space opens after geometry changes, names and measurements return to their preferred anchor or a better nearby placement; the previous offset breaks ties to keep equally suitable placements stable. Candidates that cannot improve the current score skip collision queries. Layout choices are transient and not serialized, so a reload or image export can choose another equally valid arrangement. No animation or time-dependent simulation runs.

A spatial hash limits nearby collision work. Each candidate inspects at most 512 indexed obstacles per category; crowded/oversized queries are treated conservatively rather than assumed clear. Polygon-interior queries additionally inspect at most 512 polygon vertices in total before treating the remaining overlap as occupied. Adjacency detection also inspects at most 512 obstacles and skips edges spanning more than 256 index cells. Paths above 512 points and text content reserve their bounds; after roughly 20,000 boundary segments, remaining geometry also uses conservative bounds. Those bounds do not supply polygon adjacency, but other polygons' bounds still exclude completed polygon measurements. Ellipse boundaries use the engine's existing 48-segment approximation, arrowheads reserve their bounds, and dashed strokes reserve continuous boundaries. These fallbacks favor readability and bounded work, but may move names or omit measurements where a more expensive search could find space. Ordinary selection handles, grid dots, and snap guides are not layout obstacles.
