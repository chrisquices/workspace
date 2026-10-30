# Canvas polygons, editing, and splitting

The canvas engine remains independent of application domains. Shape data, grouping, selection, drawing, and splitting contain no application-specific identities or workflows.

## Polygon shapes

Use `type: "polygon"` with the existing shape bounds and local `points` array. Points are ordered vertices; the closing edge is implicit, so do not repeat the first point at the end. At least three distinct vertices must form a simple ring with nonzero area. Concave polygons are supported. Self-intersections, overlapping edges, nonadjacent touching edges, and holes are unsupported. Point pressure is retained by the document format but does not affect polygon rendering.

Polygons use the existing style, rotation, selection, transforms, clipboard, export, and version 1 serialization. Filled interiors and visible strokes are selectable; a transparent interior does not become a filled hit target. The built-in name `polygon` cannot also be registered as a custom shape definition.

## Drawing and vertex editing

Set `canvas.config.tool = "polygon"` or use the `G` shortcut. Click or tap to place vertices. Click the first vertex, press Enter, or double-click to finish. Backspace removes the last draft vertex. Escape, a tool change, or cancellation discards the draft without modifying the document. Completed drawing creates one undo entry and selects the polygon.

Double-click a polygon, or press Enter with one polygon selected, to edit its vertices. The engine displays circular vertex handles. Drag a handle to move it. Double-click an edge to insert a vertex at the closest point on that edge. Click a vertex and press Delete or Backspace to remove it. Removing a vertex must leave at least three vertices and a valid ring. Invalid drags retain the last valid geometry. Grid snapping applies to placed or dragged points; Alt bypasses snapping. Edge insertion stays on the chosen edge.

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
