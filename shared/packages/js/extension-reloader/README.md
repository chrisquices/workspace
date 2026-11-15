# Extension reloader

Rebuilds and reloads a Chrome extension when source files change. Requires Node 22.18+ and a Manifest V3 background service worker.

## Run

From the extension app's root under `apps/`:

```sh
node ../../shared/packages/js/extension-reloader/src/index.ts
```

- After the first successful build, load `dist` through Chrome's **Load unpacked**, or reload an existing installation once.
- Later successful builds reload automatically. Failed builds log an error; saves during a build queue another build.
- Reloads reset extension state and may close its views. Webpages with content scripts still need a manual refresh.
- Stop with **Ctrl+C**. Before distribution, run a clean production build to remove the injected development helper.

## Options

- `--build "command"` — build command; default: `npm run build`.
- `--out-dir path` — build output; default: `dist`.
- `--port number` — local WebSocket port; default: `17373`. Use a different port for each running extension.
- `--watch path` — also watch an external directory, such as `../../shared/packages/js`. Repeat for multiple directories.

Dependencies, editor metadata, symlinks, and build output are excluded from watching.

## Verify

From `shared/packages/js/extension-reloader`:

```sh
npm run quality:check
npm test
```
