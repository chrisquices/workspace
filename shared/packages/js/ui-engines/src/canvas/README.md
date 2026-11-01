# Canvas polygons, editing, splitting, and merging

The canvas engine remains independent of application domains. Shape data, grouping, selection, drawing, splitting, and merging contain no application-specific identities or workflows. Shapes use the built-in types: draw, ellipse, polygon, line, arrow, text, and note, with rectangle, diamond, and triangle accepted as polygon presets. Documents and clipboard imports with unsupported shape types are rejected in full with an error; existing canvas content is retained.

## Document background

The background belongs to `document.background`. Supply it in the initial document:

```ts
document: {
    version: 1,
    background: 'transparent',
    shapes: [],
},
```

With no initial document, the engine creates an empty document with a white (`#ffffff`) background. Supplied documents require a valid CSS background color. There is no separate `backgroundColor` configuration option.

Assign `canvas.config.document.background = '#f8fafc'` to update the background without replacing shapes, groups, or selection. The change is undoable and redraws the canvas; assigning the existing value creates no history entry. Like other document configuration updates, it waits for active interactions or transactions to finish. Replacing `canvas.config.document` retains its whole-document behavior, including clearing selection and history.

State snapshots, document serialization, clipboard documents, undo/redo, and rendering read the document background. Image exports use it by default; an explicit `createImageExport({background: 'transparent'})` overrides only that export.

## Grid appearance

Set `gridColor` to a CSS color to control the grid dots. It defaults to `#94a3b866`. Assigning `canvas.config.gridColor` validates the color and redraws the canvas. Resolve application CSS tokens with `getComputedStyle()` before passing them to the engine.

Dots retain their configured spacing and fade with their screen distance (`gridSize × zoom`): full configured opacity at 12 CSS pixels or more, a linear fade between 12 and 4 pixels, and no dots drawn at 4 pixels or less. This multiplies any opacity already present in `gridColor`, does not depend on minimum/maximum zoom, and does not change snapping. Canvas drawing state is restored afterward so the fade does not affect shapes or labels.

## Grid snapping

When `gridEnabled` and `snappingEnabled` are both true, drawing points, arrow endpoints (including Shift-constrained endpoints), freehand samples, dragged vertices, and polygon/path resize points use the document grid. Grid snapping takes priority over alignment guides and arrow attachment points. An arrow binds only when its attachment can respect the grid; following a transformed target snaps its changed endpoint and updates or detaches that binding. Turning either setting off retains free placement. Zoom and modifiers do not bypass enabled snapping.

Mouse movement, arrow keys, duplicate, and paste share grid translation. Arrow keys move one grid interval; Shift moves ten. With grid snapping disabled they retain 1/10-document-unit movement. Holding keys retains the existing single undo transaction. Movable members share one translation, preserving groups and leaving locked members untouched. Bounds use actual path endpoints and polygon vertices, excluding decorative arrowheads. The default copy offset is the nearest positive whole-grid multiple to 20 document units; repeated pastes advance by that offset.

Translation aligns the moved selection's geometry bounds on the moved axes; it does not rewrite individual vertices or alter distances between selected shapes. Consequently, previously imported/off-grid geometry or a group containing incompatible offsets may retain those internal offsets. Changing grid settings, loading documents, undo/redo, and explicit host geometry APIs do not silently rewrite saved geometry. Text layout dimensions, curves between control points, arrowheads, and annotations are not grid vertices.

Rotation uses 90-degree increments while grid snapping is enabled, preserving the original geometry. A candidate whose pivot would leave control points off-grid is rejected, retaining the last valid preview and reporting `grid-constraint` on release. Resizing rejects constrained non-polygon geometry that cannot remain on-grid; polygon/path points use their validated snapped positions. With snapping disabled, rotation retains free angles and Shift's 15-degree increments.

Interactive edge insertion uses the nearest interior grid point that actually lies on the edge; if none exists, it reports `grid-constraint`. Interactive divisions must produce grid-aligned boundary intersections, otherwise the cut is rejected with the same error. These operations never bend an existing boundary merely to satisfy snapping. Closing a boundary through an existing line uses the exact intersection; if the resulting polygon or retained line endpoints would fall off-grid, the completing line is rejected with `grid-constraint`. Programmatic vertex insertion and `applyShapeSplit()` retain exact caller-supplied geometry.

## Interaction colors

Set any `overlays` colors independently. Omitted fields use the existing defaults:

```ts
overlays: {
    color: '#2563eb',
    handleFill: '#ffffff',
    marqueeFill: '#2563eb18',
    snapGuide: '#e11d48',
},
```

`color` controls selection and marquee outlines, handle borders, selected vertices, and line previews. `handleFill` fills unselected handles and draft points. `marqueeFill` fills the drag-selection rectangle; `snapGuide` colors alignment guides. Shape strokes, measurement labels, and grid dots keep their separate settings.

Values must be valid CSS colors; resolve application tokens with `getComputedStyle()` before passing them. Assign a field (`canvas.config.overlays.color = '#aabbcc'`) or a partial object (`canvas.config.overlays = {color: '#aabbcc'}`) to redraw immediately. Partial updates retain other colors; omitted or `undefined` values retain their current values. Unknown properties, invalid colors, and deletion of required fields are rejected. These colors are presentation settings, excluded from document serialization and image exports.

## Hover and selected fills

Use `shapeStates` to change interactive fills without changing saved shape styles:

```ts
shapeStates: {
    hoverFill: '#60a5fa33',
    selectedFill: '#2563eb55',
    selectedPulse: true,
},
```

Both color overrides are omitted by default and `selectedPulse` defaults to `false`. An omitted override uses the shape's own `style.fill`. Selection takes precedence over hover, including when only `hoverFill` is configured. The fills apply to built-in polygons (including rectangle, diamond, and triangle presets), ellipses, and notes. Text, freehand, lines, and arrowheads retain their existing painting. Shape opacity still applies; outlines, labels, and text do not pulse.

`selectedPulse` modulates each selected shape's resolved fill opacity between 82% and 100% over a synchronized 1.6-second cycle. It also works with the original fill when `selectedFill` is omitted. Frames are requested only while an eligible selected fill intersects the viewport; transparent fills, empty selection, hidden shapes/documents, and reduced-motion preferences do not keep an animation running. Destruction cancels the frame and removes listeners. Animation redraws the visible canvas but does not emit state notifications or create history entries.

Colors must be valid CSS colors, and `selectedPulse` must be a boolean when supplied; unknown keys and invalid values are rejected. Resolve CSS tokens before passing them. Assigning `canvas.config.shapeStates = {...}` replaces these settings, with omitted fields reverting to their defaults. Nested assignments update one field, such as `canvas.config.shapeStates.selectedPulse = false`; setting a color to `undefined` or deleting it restores the original fill. Assign `{}` to clear all overrides and disable animation.

Hover follows the existing Select-tool hit target and clears when the pointer leaves the canvas. These settings do not change hit testing: a shape with a transparent stored fill still requires its painted border or label to be hit. All state fills and pulsing are excluded from serialization, clipboard data, undo history, and image exports.

## Polygon shapes

Rectangle, triangle, and diamond are creation presets, not separate stored geometry. Their tools and `addShape({type: "rectangle" | "triangle" | "diamond", ...})` produce ordinary `type: "polygon"` records. Existing documents and clipboard data containing these preset types are normalized on load, keeping their IDs, bounds, rotation, style, and data; subsequent serialization writes polygons with explicit vertices. All of them support the same vertex editing and division operations. Other shapes such as text, lines, and ellipses retain their existing types.

Use `type: "polygon"` with the existing shape bounds and local `points` array. Points are ordered vertices; the closing edge is implicit, so do not repeat the first point at the end. At least three distinct vertices must form a simple ring with nonzero area. Concave polygons are supported. Self-intersections, overlapping edges, nonadjacent touching edges, and holes are unsupported. Point pressure is retained by the document format but does not affect polygon rendering.

Polygons use the existing style, rotation, selection, transforms, clipboard, export, and version 1 serialization. Filled interiors, visible strokes, and native label text are selectable; a transparent interior does not become a filled hit target.

When both grid and snapping are enabled, box resizing snaps the dragged handle or edge in document coordinates, independent of zoom and where inside the handle it was grabbed. Ordinary corner handles snap to grid points. Side handles and proportional resizing snap along their constrained path to a grid-line crossing. Each resized polygon then snaps every vertex to its nearest document-grid point, including polygons within a group. The snapped result is previewed while dragging and committed on release as one undoable resize. Polygon IDs, rotation, and other properties are retained; snapping can slightly change angles, proportions, or an off-grid anchor, including with Shift or Alt resizing. If rounding would merge vertices, cross or overlap edges, collapse or reverse the polygon, or exceed geometry limits, the entire resize candidate is rejected and the last valid preview remains. Multi-selection resizing applies all selected candidates together, so a rejected polygon cannot leave part of the selection resized. Line, arrow, and stroke points also snap; other constrained geometry must pass the grid check described above. Disabling grid or snapping retains free resizing.

## Polygon and ellipse overlap

`overlapEnabled` defaults to `true`. Set it to `false` to prevent edits from introducing or increasing overlapping polygon or ellipse interiors:

```ts
overlapEnabled: false,
```

The setting is reactive (`canvas.config.overlapEnabled = false`) and is not saved in the document. Shared edges, corner contact, and tangent ellipse boundaries are allowed. Checks cover polygon–polygon, ellipse–ellipse (including circles), and ellipse–polygon interiors using their actual rotated geometry, including concave polygons, containment, and transparent interiors. Hidden and locked polygons and ellipses still occupy their geometry. Lines and arrows can overlap these shapes and each other; text, notes, and strokes are also outside this rule. The Line tool retains its polygon division and boundary-completion behavior: resulting polygons must pass the same overlap guard.

Creation, movement, resizing, rotation, vertex edits, duplication, paste, and host shape mutations share the same guard. Grouped or batch changes are accepted or rejected together. Interactive polygon and ellipse previews can overlap other shapes freely; overlap is checked when the action completes. A valid pointer action commits as one undoable change. Releasing at an invalid position restores the action's starting geometry and reports one `onError` with ID `shape-overlap` and `metadata.shapeIds`. Moving through overlap and finishing in a valid position produces no overlap error. Cancelling a gesture restores its original state without an overlap error. A rejected Line segment leaves its start ready for another endpoint and retains all previously committed lines; rejected host operations return `false`. Rejections do not add history or clear redo. Other geometry validation and snapping constraints retain their existing behavior.

Held arrow keys preview movement in the same way and validate when the last arrow key is released, focus leaves the canvas, or another action finishes the keyboard transaction. Escape restores the starting document. Vertex drags validate on release; a rejected drag restores its own starting geometry while retaining earlier valid edits in the vertex session. Accepted vertex edits still share the session's single undo entry.

While overlap validation is deferred, `CanvasState.shapes`, `getShape()`, serialization, clipboard copies, and image exports retain the pre-action shapes. The canvas and interaction bounds show the attempted placement. This keeps unvalidated geometry out of persistence through `onChange`; accepted geometry is published on completion. Host document mutations return `false` while an unvalidated keyboard preview is active.

Existing overlapping documents remain loadable, and changing this setting does not move existing shapes. An edit may retain or reduce each existing pair's intersection area but may not increase it or overlap a new polygon or ellipse. Pointer and keyboard edits compare against their transaction's starting geometry; other mutations compare against the current document. Splitting a polygon carries its existing overlap allowance into the two exact subdivisions. Whole-document replacement and undo/redo restore their supplied or recorded state without overlap enforcement.

Polygon pairs retain vertical-span area integration. Ellipse pairs and ellipse–polygon pairs integrate their actual boundary arcs and straight segments; they do not use the drawing/annotation polygon approximation. Ellipse intersections use bounded root isolation, and concave polygon intersections can contain multiple separate regions. Bounds discard distant pairs; geometry and pair areas are cached. Numeric tolerance handles floating-point boundary contact and negligible area changes. A shared per-change calculation budget bounds intersection and containment work: the change is rejected with `overlap-check-limit` when its area cannot be determined within that budget. Simplify the involved shapes to proceed. As with polygon checks, extremely small overlaps within the numeric tolerance are treated as contact.

With overlap disabled, paste and duplicate try their requested/default position first, then search nearby positions by translating the entire copied set together. Search spacing follows the set's bounds, rounded up to whole grid intervals when snapping is enabled (20-document-unit intervals otherwise). The search checks at most 256 positions within eight rings and shares one overlap-calculation budget. It preserves relative positions, groups, and internal arrow bindings, and uses the same polygon and ellipse collision rules, including hidden/locked shapes and allowed boundary contact. A bounded search can miss other free positions: exhaustion reports `copy-placement-unavailable`, while computational exhaustion reports `overlap-check-limit`. Polygons or ellipses that already overlap within the copied set report `shape-overlap`, since translation cannot separate them. A failed search changes neither selection nor history. With overlap enabled, paste and duplicate retain their requested/default offsets without searching.

## Drawing and vertex editing

Hold either Ctrl or Cmd while creating a rectangle, ellipse, diamond, or triangle to draw a square, true circle, regular diamond (equal diagonals and sides), or equilateral triangle respectively. With grid snapping enabled, triangles approximate equilateral geometry while keeping every vertex on-grid. The preview responds to modifier presses/releases during a drag, including while the pointer is stationary. The same constraint applies to click-created defaults. Releasing the modifier restores the unconstrained drag; Shift alone retains its existing behavior, and Ctrl/Cmd takes precedence when combined with Shift. Completion keeps the current tool active and creates one undoable change. These are creation constraints, not permanent restrictions on later edits.

With grid snapping enabled, constrained squares and circles use whole-grid sizes; diamonds and triangles use even-grid widths so their midpoint vertices remain on-grid. Unsnapped equilateral triangles use `height = width × √3 / 2`. **A nondegenerate equilateral triangle cannot have all three vertices on a square grid.** Grid snapping therefore remains authoritative: for the snapped base width, the triangle chooses the neighboring grid height whose equal sides are closest in length to its base, with a minimum height of one grid interval. Coarse grids can produce a visibly imperfect equilateral approximation. Turning either grid or snapping off allows the exact equilateral constraint; the modifier never bypasses snapping.

Set `canvas.config.tool = "line"` or use the `L` shortcut. Click or tap the start, then click each connected endpoint. Every completed open segment immediately becomes an ordinary saved `line` shape and creates one undo entry. A closing or dividing segment commits its resulting polygons in that same single action. Moving the pointer previews only the next segment; releasing the pointer never completes it. There is no Enter or double-click completion step, separate `polygon` tool, or `G` drawing shortcut. The Line tool continues from each accepted endpoint until a boundary closes, a polygon is divided, or the pending interaction is cancelled.

When a new segment closes one or more simple boundaries, those bounded faces automatically become `polygon` shapes in that segment's same undo operation. Closure uses connected saved lines and existing polygon boundaries, including exact crossings through edge interiors; it does not depend on the order in which earlier lines were drawn. A neighboring polygon's boundary can supply a shared edge without changing that polygon. Retracing an existing line or polygon edge is allowed; connected topology shares coincident edges when identifying completed boundaries. Locked or grouped polygons can supply unchanged shared boundaries. A closure that would consume a locked or grouped line reports `line-target-unavailable`; unlock or ungroup those lines first.

Only the line portions used by new polygon boundaries are consumed. Preceding tails and overshoots remain as saved lines. Consumed line records are removed; retained portions receive fresh IDs, preserve the source line's style, label, text, data, visibility and rotation, and remain independent shapes. New polygons receive fresh IDs, the current drawing style, the default `Label`, and no group or application data. Opaque data on consumed lines is not combined into polygon data. Arrows bound to removed lines detach without moving their endpoints. Undo restores the exact previous records, bindings and selection; redo restores the same generated IDs. Applications that attach identities to line data must reconcile replacements through ordinary change notifications.

Ctrl/Cmd+Z, Backspace in Line, or `applyUndo()` undoes the latest document action even while the next segment is previewing. Undoing a closing segment removes its resulting polygons and restores the previously saved open lines; undoing a dividing segment restores the original polygon. Redo works through the regular document history. While Line is active, history also restores the pending start so drawing can continue from the removed segment's start. When there is no document undo entry, undo merely discards the pending start. A successfully closed boundary or division clears that pending start and leaves Line active for a new sequence. Escape returns to Select and discards only the pending segment; tool changes, cancellation, pinch navigation, window focus loss and read-only activation likewise retain every completed line.

Unclosed saved lines participate in normal selection, grouping, locking, transforms, clipboard, serialization, image exports and history. Existing saved `line` shapes and `addShape({type: "line", ...})` use the same representation; host creation does not itself run automatic closure. No new document version or hidden topology records are needed. The only transient state is `CanvasState.lineDraft: {start, preview} | null`, with document-coordinate points and interaction `line-drawing`. Host document mutations remain blocked while this pending segment is active, as with the Arrow draft. There is no `polygonDraft` or `polygon-drawing` state.

Completion validates the entire result before publishing any geometry. Repeated endpoints, invalid divisions, off-grid intersections, polygon overlap, locked/grouped line consumption, and shape/point limits retain the pending start and preserve history and redo. Open lines can pass through occupied polygon or ellipse interiors regardless of `overlapEnabled`; a valid polygon split uses its existing overlap allowance. With overlap disabled, a closure enclosing or intersecting an occupied polygon or ellipse is rejected by the normal overlap guard. Segments that do not form a valid cut can remain independent lines over polygon interiors; existing polygon boundaries are never reused to create duplicate interior polygons. Connected geometry calculations have a shared bounded work budget and report `line-check-limit` when exceeded; very large connected drawings can be rejected without any partial change. Without grid snapping, nearby visible line/polygon vertices and edges supply endpoint snapping when snapping is enabled; this nearby search examines at most 20,000 points. Grid snapping remains authoritative.

Every tool stays active after completing its action, including arrows, creation presets, ellipses, freehand, text, and notes. Completing or committing a drawing never switches to Select. Choose another tool explicitly or press Escape to return to Select; enabling read-only still enforces its existing tool restrictions.

Arrow (`A`) uses two clicks or taps: place the start, release, move to preview, then click the endpoint. Holding the pointer is unnecessary, and releasing it never completes the arrow. Each completed arrow is one undoable change; Arrow stays active for the next one. Grid snapping, Shift's 45-degree direction constraint, and endpoint bindings remain available (Alt disables binding for the endpoint being placed). The live preview includes its measurement when measurement labels are enabled.

An unfinished arrow lives only in `CanvasState.arrowDraft`, with interaction `arrow-drawing`; it is excluded from saved shapes, serialization, hit queries, and image exports. Ctrl/Cmd+Z, Backspace, or `applyUndo()` discards that start without undoing document content; draft redo is unsupported. Escape discards it and returns to Select. Changing tools, pointer cancellation, starting a two-finger pinch, window focus loss, or enabling read-only also discards it. A repeated endpoint reports `invalid-arrow` and keeps the start ready for another click. Geometry and shape limits likewise leave the document unchanged. Document mutations are blocked while the draft is active, as with a pending Line segment.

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

Set `onShapeDoubleClick` to receive the ID of a polygon or ellipse double-clicked inside its geometry in Select mode. The callback receives only that string; retrieve the current shape through `getShape(id)`:

```ts
canvas.config.onShapeDoubleClick = function (id) {
    const shape = canvas.getShape(id);
    // Use the shape in the application's own interaction.
};
```

The callback is also accepted in the initial `config`, can be replaced at runtime, and can be disabled by assigning `undefined`. It follows the engine's callback validation and exception isolation. It works for locked shapes and in read-only mode, and does not itself change the document, enter editing, or add history. The preceding clicks retain ordinary selection behavior.

Picking uses the same topmost visible target as `getShapeAtPoint()`, including its label priority and painted-geometry rules. Overlapping shapes do not emit multiple callbacks or click through a noneligible target. Transparent unpainted interiors remain unpickable. Native name text, group name text, and lock icons have their own double-click behavior and do not emit this callback. Polygon edges and vertices keep their existing 6- and 8-CSS-pixel editing tolerances and take priority over interior dispatch. Ellipses require a point strictly inside their rotated ellipse. Visible labels and lock icons take priority over geometry, with independent native actions and optional overrides described below.

Lines, arrows, strokes, text, and notes do not emit this callback. Text and notes retain their existing double-click editing in writable mode. Other tools and active pointer gestures do not dispatch it.

## Selectable read-only mode

Set `canvas.config.readOnly = true` to prevent user edits while retaining selection, Shift/Ctrl/Cmd-click, marquee selection, copy, pan, zoom, hit queries, and export. Edit handles and editing keyboard/clipboard paths are disabled. Enabling the mode cancels active edits and enters the select tool, except that an active hand tool remains available. Only select and hand tools can be assigned while read-only is enabled. Disabling the mode does not restore a previous editing tool.

Shift, Ctrl, and Cmd are interchangeable selection modifiers: click an unselected shape to add it, or a selected shape to remove it. Only the clicked shape toggles, including when it belongs to a group. This includes labels, lock icons, locked shapes, and read-only selection. Holding any of these modifiers when starting a marquee preserves the existing selection and adds its hits; an empty modified click preserves the selection. These aliases apply only to selection; Shift's drawing and transform constraints retain their existing behavior.

Read-only governs user interactions and interactive editing entry points. Explicit host methods such as `addShape()`, `setShape()`, `removeShapes()`, `applyShapeSplit()`, vertex insertion/removal, undo/redo, and `config.document` remain available for programmatic updates. This setting is not an authorization boundary; applications retain responsibility for authorization and persistence.

## Locked shapes

Locked shapes remain discoverable through `getShapeAtPoint()` and `getShapesInBounds()` under the usual visibility and painted-geometry rules. They support click, Shift/Ctrl/Cmd-click, marquee, select-all, and programmatic selection independently of group membership. Point queries return the topmost hit, including a locked shape; they do not click through it. Applications can use that ID for their own context menu and unlock it with `canvas.setShape(id, {locked: false})`.

Clicking a locked shape selects it without starting a drag. Locked shapes have no edit handles and cannot be moved, resized, rotated, edited, erased, deleted, split, restyled, or regrouped. Unlocking must be a separate update before other shape changes. A selection containing locked shapes hides resize/rotation handles and cannot be grouped; movement started on an unlocked member and other selection edits affect only unlocked members. An unselected locked member does not prevent another member of its group from being moved, resized, or edited.

Clipboard copy includes locked shapes, and paste creates new unlocked copies without changing the originals. The duplicate-selection action skips locked shapes. Locked arrows keep their geometry when bound targets move; their bindings remain and resume following targets after unlocking. Removing a bound target only clears its obsolete binding, leaving the locked arrow in place.

Locking protects editing operations, not document ownership: undo/redo and whole-document replacement can restore a different lock state or geometry. Read-only mode retains these selection capabilities while continuing to block interactive edits.

## Dividing polygons

Activate the Line tool, then complete a segment through a polygon interior from one boundary or outside point to another. A valid cut automatically identifies the crossed visible polygon and divides it immediately; prior selection is not required. A single selected eligible polygon takes precedence when the segment makes a valid cut through it. If several eligible polygons can be divided and none is explicitly selected, the segment remains an open line; select the intended polygon to divide it. The two resulting polygons are independently selectable, and Line remains active. With grid snapping enabled, clicks and resulting intersections must lie on grid points. With grid snapping off and snapping enabled, nearby boundary picking targets diagonal edges exactly. The pointer preview uses the same snapped point as the committed click. Segments that are not valid cuts, or cross hidden, locked, or grouped polygons, can remain ordinary lines over those shapes. Ordinary lines can also build a neighboring boundary. This is one straight division at a time; a bent multi-segment divider is not supported. The division uses the interior chord; portions of its defining segment outside the divided polygon are not added as lines.

The Line tool is the interactive division tool; there is no separate `split` tool or `S` shortcut. Automatic division requires a visible, unlocked, ungrouped polygon and a valid cut; an ineligible or ambiguous target does not prevent drawing an open line. Once an eligible division is chosen, grid, geometry, overlap, and document limits still reject an invalid resulting change through `onError`, preserving the pending start and the document. Explicit `applyShapeSplit()` calls retain their target and cut validation errors.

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

Call `canvas.applyShapeMerge(ids)` with at least two distinct existing polygon IDs. It returns the new ID or `false`. Select the desired shapes and pass `canvas.getState().selectedIds` to merge a selection. The application owns the menu; failures use the existing engine `onError` callback, so callers should not display a second error for a `false` return.

Inputs must have nonoverlapping interiors and connect through shared edges into exactly one simple outline. Partial shared edges and opposite vertex ordering are supported, including rotated and concave polygons. The engine nodes edges at existing vertices, removes shared segments and redundant collinear boundary vertices, and requires a single nonbranching boundary. Disconnected selections, point-only contact, holes, self-contact, overlapping inputs, and unsupported shape types are rejected without changing selection, geometry, undo, or redo. Geometry comparisons use the engine's floating-point tolerance. A bounded calculation budget rejects unusually complex selections with `merge-check-limit`; even otherwise valid polygons can exceed this budget. The merged result must also satisfy the configured vertex limit and document geometry limits.

Every source must be unlocked. Grouped shapes are allowed: only the supplied IDs are replaced, existing groups and unmerged members remain, and empty groups remain available for reuse. Ordinary selection contains only the selected members. The result has a fresh ID, `label: "Label"`, no group, `data: null`, empty text, no bindings, default visibility/opacity/locking, zero rotation, and the current `canvas.config.style`. No source properties are inherited. Geometry is expressed as document-aligned bounds and local polygon points. The result occupies the highest removed source's stacking position and becomes the sole selected shape.

With grid snapping enabled, every resulting outline vertex must already lie on the grid. Merge does not move or bend boundaries to satisfy snapping; off-grid results report `grid-constraint`. With overlap disabled, the usual guard compares the result against other polygons and ellipses, including hidden and locked shapes. Existing overlap allowances from the nonoverlapping sources are added, allowing an unchanged union while still preventing new or increased overlap.

Source removal, result insertion, selection, and detachment of arrows bound to removed IDs form one atomic undo operation. Arrows retain endpoint positions; undo restores all original IDs, properties, memberships, bindings, and selection, and redo uses the same merged ID. A programmatic merge can join a caller-owned transaction. Finish active drawing, editing, pointer, or keyboard interactions first. As with other explicit host document methods, this API is available in read-only mode; application authorization remains the caller's responsibility.

## Native shape labels

Every shape has a required, nonblank `label` string, separate from its `text` content and unique `id`. New shapes default to `'Label'` when no label is supplied. Set it at creation or update it through the regular shape API:

```ts
canvas.setShape(id, {label: 'Class A-2'});
```

Two top-level boolean settings independently control label visibility. Both default to `true`:

```ts
labelsEnabled: true,
groupLabelsEnabled: true,
```

`labelsEnabled` controls native shape names and their lock icons. `groupLabelsEnabled` controls group names on each member shape. With both enabled, the group name appears centered 16 CSS pixels below the native name, using the same 12px monospace font, stroke color, and opacity. With only group labels enabled, grouped shapes show their group name at the normal label position with no icon or empty first row. Ungrouped shapes have no group label. Turning both off hides all name annotations; shape text content and measurement labels remain controlled separately.

Assign `canvas.config.labelsEnabled` or `canvas.config.groupLabelsEnabled` to redraw immediately. Both settings also appear in `getState()`. Only visible rows occupy annotation space, contribute to label hit targets and export bounds, or appear in image exports. Hidden lock icons cannot be clicked or double-clicked. Visible group names select their owning shape without selecting its other group members. Both rows retain their screen size while zooming; exports render the enabled rows at their base document size. Renames, membership changes, and visibility toggles update the label layout and its caches.

These are presentation settings: toggling them creates no undo entry and does not change saved names, group memberships, clipboard data, or document serialization. Invalid nonboolean values are rejected at initialization and on reactive assignment. Persist the settings separately if the application needs to restore visibility preferences.

Empty or whitespace-only labels are rejected by creation and update APIs. Labels are included in `getShape()`, state snapshots, serialized documents, clipboard copies, undo/redo, and duplicated or divided shapes. Existing version 1 documents with missing, empty, or whitespace-only labels load with `label: 'Label'`; meaningful labels are preserved. New exports always include the field. `CanvasDocumentInput` accepts these older documents, while `CanvasSerializedDocument` describes normalized output. Labels need not be unique. They use the existing `maxTextLength` limit (minimum 5 to accommodate `'Label'`) and locking rules. The engine owns the native in-place label input, persisted value, and canvas rendering. Applications can override the double-click interaction and provide their own editing UI.

The engine draws one horizontal line of 12px monospace text with no background, using the shape's stroke color and opacity. A 14px [Lucide lock](https://lucide.dev/icons/lock) or [lock-open](https://lucide.dev/icons/lock-open) icon precedes it with a 4px gap, reflecting `shape.locked`. The raw SVG paths are rendered directly on the canvas without runtime asset loading. Icon and text are centered together. Whitespace is collapsed for display without changing the stored string. Polygon labels use the area center; if that point falls outside a concave polygon, an interior position is used instead. Lines use their midpoint; arrow labels sit beside their midpoint, perpendicular to the arrow, with enough clearance for the entire icon/text box and a 6px gap from their line and arrowhead. They prefer the upper side, or the left side for vertical arrows, independently of endpoint order. Other shapes use their center. These are preferred positions: the shared annotation layout may move a label nearby to avoid other labels, measurements, and drawn edges. Labels retain their screen size during zooming and follow movement, rotation, and resizing while remaining horizontal. Long labels may extend beyond the shape; they are not clipped, wrapped, or fitted automatically.

In Select mode, clicking the visible label text or its lock icon selects its owning shape, including transparent polygon interiors and locked shapes. Clicking the icon does not start a drag; double-clicking the icon toggles that shape's lock state as one undoable change through the usual change notifications. Both clicks must begin on the same icon in Select mode. It does not toggle other selected or grouped shapes. Double-clicking native name text opens an engine-owned single-line input at that label. Double-clicking group name text edits the shared group name at the clicked member, with the typed preview appearing on every visible member simultaneously. These text targets take priority over the geometry underneath, including polygon edges and vertices; shape-interior callbacks and text/note content editing remain separate. Icon picking follows its constant screen size and actual placed position. Labels render above shape geometry; overlapping label hits follow the topmost shape's label, then picking falls back to geometry. Read-only mode allows selection but prevents native label edits and the lock toggle; other tools do not intercept these double-click actions. Label hit testing and rendering respect shape order, visibility, and opacity. Transparent stroke color hides the label and icon, just as it hides measurement text. Labels do not change polygon geometry, overlap checks, snapping, or selection handles. Image exports include labels, icons, and enabled completed-edge measurements at their base document size (12-unit text, 14-unit icon), scaled by the export's `scale`, independently of the current zoom. Exports use the same placement algorithm with a fresh layout at zoom 1, so they are not screenshots of the current viewport. Automatic export bounds include all drawn annotations; explicit bounds can crop them. Unfinished drafts remain excluded.

Enter confirms a nonblank label within `maxTextLength` as one undoable change. Blank input remains open and is marked invalid. Escape or blur cancels and restores the original display on every affected member; switching tools, hiding the edited row, enabling read-only mode, or destroying the engine also discards the draft. Camera changes, zoom, resize, and scrolling reposition the input using the current annotation layout and viewport clipping. Native editing cannot start from a locked shape; renaming a group from an unlocked member updates its shared name for all members, including locked siblings.

Drafts are presentation-only: `getShape()`, state notifications, serialized documents, clipboard data, and image exports retain the saved names until Enter. Typing does not emit saved changes or add history. Host shape/group mutations, undo/redo, and document replacement are blocked while the label input is active; finish or cancel the edit first. `resetInteraction()` also cancels it.

Each double-click action has an independent optional override:

```ts
onLabelDoubleClick: function (shapeId) { /* Open application shape-name UI. */ },
onGroupLabelDoubleClick: function (groupId) { /* Open application group-name UI. */ },
onLockDoubleClick: function (shapeId) { /* Handle the lock action. */ },
```

A supplied callback completely replaces that target's native behavior, including when the callback returns or throws. Callbacks receive only the corresponding ID, follow the normal callback exception isolation, and work for locked shapes and in read-only mode. Lock callbacks retain the requirement that both clicks begin on the same visible icon. Initial configuration and reactive assignments accept a function or `undefined`; assigning `undefined` restores that target's native behavior. Other overrides and `onShapeDoubleClick` remain independent. Ordinary click selection still happens before double-click dispatch.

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

`measurement.labels` defaults to true. Labels show during polygon/arrow drawing and on polygon, rectangle, diamond, triangle, line, and arrow edges, including during edits. They use 12px monospace text, no background, and the shape's stroke color and opacity; polygon drafts use the current drawing stroke color. Closed-edge labels prefer the outside edge midpoint according to ring winding; open-edge labels prefer one consistent side. Shared annotation placement can move them nearby. Labels retain their screen size while zooming. Completed measurements are omitted when their edge's screen length is shorter than the measured text box, or when no clear nearby placement is found. Draft lengths remain visible using the least-overlap fallback. At most 500 measurement candidates near the viewport are considered per layout, with active previews first; exports apply that same cap over the whole document at zoom 1. Measurements are visual annotations, not selectable shapes or hover-only tooltips, and enabled completed measurements are included in image exports.

Each displayed measurement connects to its measured edge midpoint with a solid 1px line that stops at the label box. The connector follows the final collision-adjusted label position and retains its screen width while zooming. Straight runs merged into one measurement use the entire run's midpoint. Connectors inherit the shape's stroke color and opacity; optionally set `measurement.connectorColor` to a valid CSS color to override their color without changing the text or shape. This field is reactive, and omitting it or setting it to `undefined` restores the stroke-color default. Hidden or omitted measurements have no connectors. Connectors appear in exports, do not affect label placement, and are not routed around other geometry or annotations.

Replace `canvas.config.measurement` to change the system and compatible units together; individual valid fields are also reactive. Changing measurement settings or `gridSize` recalculates measurements without moving shapes or adding history. **Persist measurement configuration and `gridSize` alongside the serialized document** if the scale must survive reloads: the document itself continues to contain only version, background, and shapes.

## Shared annotation placement

Shape names and their lock icons reserve space first, followed by active drawing measurements and then completed-edge measurements. One layout supplies painting, label/icon picking, viewport culling, and export bounds. The engine checks each annotation's full box with a 4px clearance against other annotations and drawn boundaries (including arrowheads and draft lines). Ordinary shape interiors remain available for labels; fills are not treated as solid exclusion zones. Shape geometry, persisted data, selection bounds, and measurements themselves are never moved or changed.

Placement checks the preferred anchor and 24 nearby alternatives, plus the previous offset when available. Search distances are bounded: up to 80px across the preferred direction and up to 160px along it. Polygon labels prefer their interior bounds. A completed polygon measurement beside another polygon's opposite-facing parallel boundary first tries the inward midpoint and nearby alternatives wholly inside its own polygon. Partial shared edges count; corner contact alone does not. Adjacency allows touching boundary strokes plus 1 CSS pixel of tolerance. Internal candidates must clear names, other measurements, and all drawn boundaries; if none fits, the ordinary outward search applies. The rule uses actual rotated polygon points and boundary checks for concave shapes, and does not change draft or open-edge preferences. Names are never hidden because of crowding: if every candidate intersects something, the lowest-overlap candidate wins. Measurements yield to names. This is a local layout heuristic, not a guarantee that all possible documents have a collision-free arrangement; tiny, crowded, or very long labels can still overlap, and a polygon label may move outside its polygon when necessary.

Positions use screen-sized offsets from the associated geometry. Panning alone does not relocate shape labels. Zooming can move them relative to the shape because text stays the same pixel size. When space opens after geometry changes, names and measurements return to their preferred anchor or a better nearby placement; the previous offset breaks ties to keep equally suitable placements stable. Candidates that cannot improve the current score skip collision queries. Layout choices are transient and not serialized, so a reload or image export can choose another equally valid arrangement. No animation or time-dependent simulation runs.

A spatial hash limits nearby collision work. Each candidate inspects at most 512 indexed obstacles per category; crowded/oversized queries are treated conservatively rather than assumed clear. Adjacency detection also inspects at most 512 obstacles and skips edges spanning more than 256 index cells, retaining ordinary placement when no neighboring boundary is identified. Paths above 512 points and text content reserve their bounds; after roughly 20,000 boundary segments, remaining geometry also uses conservative bounds. Those bounds do not supply polygon adjacency. Ellipse boundaries use the engine's existing 48-segment approximation, arrowheads reserve their bounds, and dashed strokes reserve continuous boundaries. These fallbacks favor readability and bounded work, but may move names or omit measurements where a more expensive search could find space. Ordinary selection handles, grid dots, and snap guides are not layout obstacles.
