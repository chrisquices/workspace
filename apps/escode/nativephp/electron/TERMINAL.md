# Escode terminal backend

The Electron main process registers a dedicated preload alongside NativePHP's
preload. It exposes `window.escodeTerminal` in the desktop app. Ordinary browser
pages do not have this bridge. The main process accepts calls only from the
NativePHP application's origin and only for sessions owned by the calling window.

The first `create()` call starts one Electron utility process. That process runs
`node-pty` and manages the shell sessions. Each session uses the user's login
shell, a requested absolute `cwd` (home by default), and an interactive login
environment. Shell output is never logged by the bridge.

## Vue panel

`resources/js/components/TerminalSurface.vue` attaches an xterm instance to each
window. `resources/js/services/terminal.ts` owns those instances, their output
listeners, and their shell connections independently of the page. Pane resizing
and switching between the grid and preview layout resize both xterm and the PTY.
Previews display live output but do not accept keyboard input.

`resources/js/composables/useTerminalWorkspace.ts` retains window IDs, names, and
the selected view during Inertia navigation. Leaving the page detaches xterm's
DOM element; returning reattaches the same instance, preserving scrollback and
running commands. Close Window closes the shell and disposes its xterm instance.
Connection failures and shell exits are displayed inside the affected window.
Ordinary browsers display a message directing the user to the desktop app.

## Bridge lifecycle

The API is typed in `resources/js/types/terminal.ts`, relative to the Escode app.

1. Call `create({ cwd, cols, rows })` to get the session ID. Output starts paused.
2. Register `onData` and `onExit` listeners and filter events by that ID.
3. Call `start(id)` after the listeners are ready; this preserves the initial prompt.
4. Forward xterm's `onData` to `write(id, data)` and its fitted dimensions to
   `resize(id, cols, rows)`. Forward `onBinary` mouse reports with
   `write(id, data, 'binary')` so their bytes survive transport.
5. Feed output into `xterm.write(data, callback)`. In that callback, call
   `acknowledge(id, data.length)`. Length is JavaScript string length, not bytes.
   Output pauses at 256 Ki characters outstanding and resumes below 64 Ki.
6. Call the unsubscribe functions returned by the listeners during teardown.
   Call `close(id)` when the user closes a terminal, including one that has exited.

Keep the output listener alive while the panel is hidden or detached, and keep
acknowledging parsed output so the shell can continue. Full page reloads, window
destruction, renderer crashes, and app shutdown close that window's sessions.
Inertia navigation within the same document does not close them.

Every command returns a promise; surface failures in the terminal UI. An exit
event with `reason: 'host-exited'` means the helper stopped. Existing sessions
cannot be recovered in that case; a subsequent `create()` starts a new helper.

## Build and maintenance

The normal Electron build bundles the helper through electron-vite's `?modulePath`
support and builds the additional preload. electron-builder rebuilds native
dependencies for the target architecture and unpacks node-pty's native library
and spawn helper from the application archive.

Composer's automatic `native:install --publish` hook has been removed because it
overwrites this customized Electron project. Do not republish over this directory
when upgrading NativePHP. Reconcile upstream Electron changes with these files
deliberately. A later manual `native:install` can restore that Composer hook, so
check it after using the installer.

Open the terminal page in the NativePHP desktop app to use the shells. The
frontend starts each session when its window first mounts. This integration does
not change the app's terminal navigation button.
