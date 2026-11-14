# Library UI backlog

Pinned priorities, in order:

1. **Paragon Clipboard** — Finder-style Copy, Paste copies, and Move here across folders. `FloatingClipboardBar` stacks above `FloatingActionBar` and moves down/up as selection appears or disappears. Implemented; manual source review only, runtime verification pending.
2. **Drag navigation** — hover over folders to open them while dragging; auto-scroll near viewport edges. Implemented; manual source review only, runtime verification pending.
3. **Folder-tree operations** — rename, move, delete, and context menus.
4. **Navigation views** — My files, Recent, Starred, Shared, and Trash.

## Clipboard behavior

- Copy with ⌘C; paste copies with ⌘V; move with ⌥⌘V. Ctrl replaces Cmd on non-Mac platforms, with Alt for Move here.
- No Windows-style cut mode or ⌘X. Copy first, choose copy versus move at the destination.
- Clipboard contents persist across SPA folder navigation, scoped to the signed-in user; a full reload clears them.
- Successful copy and move both clear Paragon's clipboard and dismiss the clipboard bar. Errors retain it for retry.
- Successful copy and move give affected destination cards or rows a 300ms fade-and-grow entrance using the installed animation utilities. A synchronous flash-data watcher marks them before rendering; no-op moves do not animate. Selection is unchanged, and reduced motion disables the entrance. Manual source review only, runtime verification pending.
- Grid thumbnails reuse Avatar's loading fallback and image entrance, matching table thumbnails while retaining fixed thumbnail dimensions.
- Copies preserve originals, include folder contents, and receive a “copy” suffix when a destination name already exists.
- Remaining priorities are pinned, not authorized for implementation yet.

## Drag navigation behavior

- Hover over a folder for 1000ms to open it from the grid, table, or folder tree without ending the drag.
- Dragged item IDs, preview, and source folder survive navigation. Drop onto the opened folder's background to move there.
- Hovering the original folder can navigate back; dropping into the original folder remains a no-op and is disabled.
- The droppable engine supports opt-in `drag.autoScroll`, accelerating toward scrollable edges and refreshing targets while the pointer is stationary.
- Hover timers stop when leaving a folder or ending the drag. Scrolling stops on drop, cancellation, lost capture, window blur, or teardown.
