# Library UI backlog

Pinned priorities, in order:

1. **Paragon Clipboard** — Finder-style Copy, Paste copies, and Move here across folders. `FloatingClipboardBar` stacks above `FloatingActionBar` and moves down/up as selection appears or disappears. Implemented; manual source review only, runtime verification pending.
2. **Drag navigation** — hover over folders to open them while dragging; auto-scroll near viewport edges.
3. **Folder-tree operations** — rename, move, delete, and context menus.
4. **Navigation views** — My files, Recent, Starred, Shared, and Trash.

## Clipboard behavior

- Copy with ⌘C; paste copies with ⌘V; move with ⌥⌘V. Ctrl replaces Cmd on non-Mac platforms, with Alt for Move here.
- No Windows-style cut mode or ⌘X. Copy first, choose copy versus move at the destination.
- Clipboard contents persist across SPA folder navigation, scoped to the signed-in user; a full reload clears them.
- Successful copy retains the clipboard. Successful move clears it. Errors retain it for retry.
- Copies preserve originals, include folder contents, and receive a “copy” suffix when a destination name already exists.
- Remaining priorities are pinned, not authorized for implementation yet.
