# Canvas polygons, editing, and splitting

The canvas engine remains independent of application domains. Shape data, grouping, selection, drawing, and splitting contain no application-specific identities or workflows.

## Grid appearance

Set `gridColor` to a CSS color to control the grid dots. It defaults to `#94a3b866`. Assigning `canvas.config.gridColor` validates the color and redraws the canvas. Resolve application CSS tokens with `getComputedStyle()` before passing them to the engine.

Dots retain their configured spacing and fade with their screen distance (`gridSize × zoom`): full configured opacity at 12 CSS pixels or more, a linear fade between 12 and 4 pixels, and no dots drawn at 4 pixels or less. This multiplies any opacity already present in `gridColor`, does not depend on minimum/maximum zoom, and does not change snapping. Canvas drawing state is restored afterward so the fade does not affect shapes or labels.

## Polygon shapes

Use `type: "polygon"` with the existing shape bounds and local `points` array. Points are ordered vertices; the closing edge is implicit, so do not repeat the first point at the end. At least three distinct vertices must form a simple ring with nonzero area. Concave polygons are supported. Self-intersections, overlapping edges, nonadjacent touching edges, and holes are unsupported. Point pressure is retained by the document format but does not affect polygon rendering.

Polygons use the existing style, rotation, selection, transforms, clipboard, export, and version 1 serialization. Filled interiors and visible strokes are selectable; a transparent interior does not become a filled hit target. The built-in name `polygon` cannot also be registered as a custom shape definition.

## Drawing and vertex editing

Set `canvas.config.tool = "polygon"` or use the `G` shortcut. Click or tap to place vertices. Click the first vertex, press Enter, or double-click to finish. Clicking beyond an earlier edge also finishes the first enclosed loop along the new segment: the engine trims the edge to its intersection and discards any preceding tail and overshoot. Closure occurs on the click, not merely while moving the pointer. Overlapping or degenerate closure attempts leave the draft intact and report an error.

Ctrl/Cmd+Z, Backspace, or `applyUndo()` removes the last draft vertex without undoing existing document content. An empty draft remains active until another point is placed or the tool is exited; draft redo is not supported. Escape cancels the draft and returns to Select. Tool changes and cancellation also discard the draft without modifying the document. Completed drawing creates one undo entry and selects the polygon. Escape likewise cancels active editing/navigation and returns to Select from the other tools.

Double-click a polygon, or press Enter with one polygon selected, to edit its vertices. The engine displays circular vertex handles. Drag a handle to move it. Double-click an edge to insert a vertex at the closest point on that edge. Click a vertex and press Delete or Backspace to remove it. Removing a vertex must leave at least three vertices and a valid ring. Invalid drags retain the last valid geometry. Grid snapping applies to placed or dragged points. Edge insertion stays on the chosen edge.

Enter commits the vertex editing session as one undo entry. Escape cancels the entire session. Clicking elsewhere or changing tools commits valid changes before continuing. Pointer cancellation, loss of window focus, or enabling read-only cancels the active session.

The public editing methods are:

- `startVertexEditing(id)`: enter interactive vertex editing.
- `applyVertexChanges()`: commit and leave the session.
- `resetVertexEditing()`: cancel and restore the pre-session document and selection.
- `addPolygonVertex(id, edgeIndex, point?)`: insert after the indexed edge's start vertex. An omitted point uses the edge midpoint. A supplied point is in document coordinates and must produce a valid polygon.
- `removePolygonVertex(id, vertexIndex)`: remove one vertex if the remaining polygon is valid.

Insertion and removal outside a session each create one undo entry, or join an existing caller-owned transaction. Within a vertex editing session they join that session's undo entry. `setShape()` remains available for replacing a polygon's local points and bounds directly.

`CanvasState` exposes `polygonDraft`, `vertexEditingId`, `selectedVertexIndex`, and the current interaction. Draft points and split preview endpoints use document coordinates.

## Selectable read-only mode

Set `canvas.config.readOnly = true` to prevent user edits while retaining selection, Shift-click, marquee selection, copy, pan, zoom, hit queries, and export. Edit handles and editing keyboard/clipboard paths are disabled. Enabling the mode cancels active edits and enters the select tool, except that an active hand tool remains available. Only select and hand tools can be assigned while read-only is enabled. Disabling the mode does not restore a previous editing tool.

Read-only governs user interactions and interactive editing entry points. Explicit host methods such as `addShape()`, `setShape()`, `removeShapes()`, `applyShapeSplit()`, vertex insertion/removal, undo/redo, and `config.document` remain available for programmatic updates. This setting is not an authorization boundary; applications retain responsibility for authorization and persistence. Existing `locked` behavior is unchanged, including exclusion of locked shapes from pointer hit tests.

## Splitting shapes

Select one visible, unlocked, ungrouped polygon, rectangle, diamond, or triangle. Set the split tool (`canvas.config.tool = "split"`, or `S`) and drag a finite line across the shape. The line is a preview until release. Escape or pointer cancellation discards it. Unsupported targets and invalid cuts report clear messages through `onError` and leave the document unchanged.

The public equivalent is `applyShapeSplit(id, start, end)`, with endpoints in document coordinates. It returns `[firstId, secondId]` on success and `false` when the cut cannot be applied. Malformed arguments follow the engine's existing validation-error contract.

A cut must meet the boundary exactly twice and have its interior chord inside the source polygon. Endpoints may lie on or outside the boundary, but not strictly inside. Concave polygons are supported when the cut produces two connected polygons. Cuts through more than two boundary crossings, tangential touches, boundary overlap, incomplete cuts, and degenerate or numerically ambiguous results are rejected. A clean transverse crossing through a vertex is supported. Ellipses, text, notes, strokes, arrows, lines, custom shapes, and grouped shapes are unsupported targets. Ungroup before splitting a grouped shape.

Both results are polygons with fresh IDs, placed together at the original z-order position and selected without a group. Source rotation and world geometry are preserved. Style, text, opacity, visibility, and opaque `data` are copied into each result. **Copying data can duplicate application-level identity fields.** The engine does not interpret or remap these fields; callers must use the returned IDs or ordinary change notifications to reconcile their own records.

Arrows bound to the removed source detach while retaining endpoint positions. Undo restores the original source ID, shape type, data, bindings, and selection; redo restores the same generated result IDs. Source removal, both insertions, selection, and binding cleanup form one atomic undo operation. Programmatic splitting may join a caller-owned transaction. Shape and point limits are checked before any replacement.

Existing Shift-click, marquee, `setSelection()`, `selectAll()`, `groupId`, `setSelectionGroup()`, and `clearSelectionGroup()` continue to provide generic multi-selection and flat grouping.


## Measurements

Measurements are optional engine configuration, separate from shape geometry. Omit `measurement` or set it to `null` to disable them. For example:

```ts
measurement: {
    system: 'metric',
    baseUnit: 'm',
    unitsPerGridSpace: 0.1,
    display: 'auto',
    labels: true,
},
```

One `gridSize` interval then represents 0.1 meters. Length is Euclidean document distance divided by `gridSize`, multiplied by `unitsPerGridSpace`; camera zoom never changes the measured length. These are calibrated approximations, not surveyed dimensions. The app chooses presets/custom values and owns any settings UI.

Supported units are metric `mm`, `cm`, `m`, `km`, and imperial `in`, `ft`, `yd`, `mi`. Base and explicit display units must belong to the chosen system. `unitsPerGridSpace` must be finite and between `1e-12` and `1e12`. `display: 'auto'` chooses the largest supported unit with a value of at least one (or the smallest unit for smaller lengths). A specific display unit fixes formatting. Text uses up to three decimal places, with scientific notation for positive values below 0.001; numeric results remain unrounded.

`canvas.measureDistance(start, end, unit?)` measures document-coordinate points and returns `{value, unit, text}`. `canvas.formatMeasurement(value, unit?)` converts a length supplied in the configured base unit. Both return `null` when measurements are disabled. For example, with meters as the base, `formatMeasurement(2530, 'km')` returns a value of 2.53. These helpers let application summaries use different units from edge labels. They measure lengths, not areas or volumes.

`measurement.labels` defaults to true. Labels show during polygon drawing and on polygon, rectangle, diamond, triangle, line, and arrow edges, including during edits. They use a monospace font, no background, and the shape's stroke color; polygon drafts use the current drawing stroke color. Closed-edge labels sit outside the edge midpoint according to ring winding; open-edge labels use one consistent side. Labels retain their screen size while zooming. Offscreen labels and overlapping labels are omitted, the active polygon preview is prioritized, and at most 500 labels are drawn per frame. Closely packed/concave geometry can therefore suppress labels. Labels are visual overlays, not selectable shapes or hover-only tooltips, and are excluded from image exports.

Replace `canvas.config.measurement` to change the system and compatible units together; individual valid fields are also reactive. Changing measurement settings or `gridSize` recalculates measurements without moving shapes or adding history. **Persist measurement configuration and `gridSize` alongside the serialized document** if the scale must survive reloads: the document itself continues to contain only version, background, and shapes.
