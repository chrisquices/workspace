import { enable } from '@electron/remote/main/index.js';
import { app, BrowserWindow, ipcMain, session, shell, WebContentsView } from 'electron';
import { join } from 'node:path';
import nativeWebPreferences from '../../electron-plugin/dist/server/webPreferences.js';

const channel = 'escode:modules';
const modules = new Set(['home', 'code', 'terminal', 'review', 'generation', 'skills', 'secrets', 'settings']);

export function registerModuleViews(getAppOrigin) {
    const workspaces = new Map();
    const owners = new Map();

    function trusted(event) {
        return (
            !event.sender.isDestroyed() &&
            event.senderFrame === event.sender.mainFrame &&
            new URL(event.senderFrame.url).origin === getAppOrigin()
        );
    }

    function moduleName(url) {
        return url.pathname.split('/')[1] || 'home';
    }

    function destination(value) {
        const url = new URL(value, getAppOrigin());
        const module = moduleName(url);

        if (url.origin !== getAppOrigin() || url.username || url.password || !modules.has(module)) {
            throw new Error('This address does not belong to an Escode module.');
        }

        return { module, url };
    }

    function snapshot(workspace) {
        const current = workspace.views.get(workspace.activeModule);

        return {
            activeModule: workspace.activeModule,
            urls: Object.fromEntries([...workspace.views].map(([module, entry]) => [module, entry.url])),
            loading: Boolean(current && !current.ready && !current.error),
            error: current?.error ?? null,
        };
    }

    function publish(workspace) {
        if (!workspace.window.isDestroyed()) workspace.window.webContents.send(`${channel}:state`, snapshot(workspace));
    }

    function arrange(workspace) {
        if (workspace.window.isDestroyed()) return;

        const [width, height] = workspace.window.getContentSize();
        const zoom = workspace.window.webContents.getZoomFactor();
        const top = Math.min(height, Math.round(workspace.top * zoom));
        const contentWidth = Math.max(0, width - Math.round(workspace.rightInset * zoom));

        for (const [module, entry] of workspace.views) {
            entry.view.setBounds({ x: 0, y: top, width: contentWidth, height: Math.max(0, height - top) });
            entry.view.setVisible(module === workspace.activeModule && entry.ready && !entry.error);
        }
    }

    function fail(workspace, entry, message) {
        entry.error = message;
        arrange(workspace);
        publish(workspace);
    }

    function redirectDevTools(workspace) {
        const host = workspace.window.webContents;
        const contents = workspace.views.get(workspace.activeModule)?.view.webContents;

        if (!host.isDevToolsOpened() || !contents || contents.isDestroyed()) return;

        host.closeDevTools();
        contents.toggleDevTools();
    }

    function navigate(workspace, value) {
        const url = new URL(value, getAppOrigin());

        if (url.origin !== getAppOrigin()) {
            if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Unsupported external address.');

            return shell.openExternal(url.href);
        }

        const target = destination(url.href);
        open(workspace, target.module, target.url.href);
    }

    function guard(workspace, contents, module) {
        function intercept(event, value) {
            const url = new URL(value);

            if (url.origin === getAppOrigin() && moduleName(url) === module) return;

            event.preventDefault();
            Promise.resolve()
                .then(() => navigate(workspace, value))
                .catch(() => {});
        }

        contents.on('will-navigate', intercept);
        contents.on('will-redirect', (event, url, _inPlace, mainFrame) => {
            if (mainFrame) intercept(event, url);
        });
        contents.setWindowOpenHandler(({ url }) => {
            Promise.resolve()
                .then(() => navigate(workspace, url))
                .catch(() => {});

            return { action: 'deny' };
        });
        contents.on('before-input-event', (event, input) => {
            if (input.type !== 'keyDown') return;

            const devToolsShortcut =
                input.code === 'F12' ||
                (input.code === 'KeyI' && ((input.meta && input.alt) || (input.control && input.shift)));

            if (contents !== workspace.window.webContents && !app.isPackaged && devToolsShortcut) {
                event.preventDefault();

                if (!input.isAutoRepeat) contents.toggleDevTools();

                return;
            }
            if (!(input.meta || input.control) || input.alt || input.shift) return;

            const target = { Digit1: 'terminal', Digit2: 'code' }[input.code];

            if (!target) return;

            event.preventDefault();

            if (!input.isAutoRepeat) open(workspace, target);
        });
    }

    function create(workspace, module, url) {
        const view = new WebContentsView({
            webPreferences: nativeWebPreferences({
                session: workspace.window.webContents.session,
                additionalArguments: [`--escode-module=${module}`],
            }),
        });
        const entry = { view, url: url.pathname + url.search + url.hash, ready: false, error: null };
        workspace.views.set(module, entry);
        const contentsId = view.webContents.id;
        owners.set(contentsId, workspace);
        enable(view.webContents);
        view.setVisible(false);
        workspace.window.contentView.addChildView(view);
        guard(workspace, view.webContents, module);

        function remember(_event, value) {
            const target = new URL(value);

            if (target.origin !== getAppOrigin() || moduleName(target) !== module) return;

            entry.url = target.pathname + target.search + target.hash;
            publish(workspace);
        }

        view.webContents.on('did-navigate', remember);
        view.webContents.on('did-navigate-in-page', (event, value, mainFrame) => {
            if (mainFrame) remember(event, value);
        });
        view.webContents.on('did-finish-load', () => {
            const current = new URL(view.webContents.getURL());

            if (current.origin !== getAppOrigin() || moduleName(current) !== module) return;

            entry.ready = true;
            entry.error = null;
            arrange(workspace);
            publish(workspace);

            if (workspace.activeModule === module) view.webContents.focus();
        });
        view.webContents.on('did-fail-load', (_event, code, _description, _url, mainFrame) => {
            if (mainFrame && code !== -3) {
                fail(workspace, entry, 'Unable to load this module. Select its tab to try again.');
            }
        });
        view.webContents.on('render-process-gone', () => {
            fail(workspace, entry, 'This module stopped. Select its tab to reload it.');
        });
        view.webContents.once('destroyed', () => owners.delete(contentsId));

        return entry;
    }

    function open(workspace, module, value, activate = true) {
        if (!modules.has(module)) throw new Error('Unknown Escode module.');

        const existing = workspace.views.get(module);
        const target = destination(value ?? existing?.url ?? (module === 'home' ? '/' : `/${module}`));

        if (target.module !== module) throw new Error('The address belongs to another module.');
        if (workspace.windowId) target.url.searchParams.set('_windowId', workspace.windowId);

        const relative = target.url.pathname + target.url.search + target.url.hash;
        const entry = existing ?? create(workspace, module, target.url);
        const addressChanged = value !== undefined && entry.url !== relative;
        const load = !existing || Boolean(entry.error) || (!entry.ready && addressChanged);

        if (activate) workspace.activeModule = module;
        if (load) {
            entry.error = null;
            entry.ready = false;
            entry.url = relative;
            void entry.view.webContents.loadURL(target.url.href).catch((error) => {
                if (error.code !== 'ERR_ABORTED' && !workspace.window.isDestroyed()) {
                    fail(workspace, entry, 'Unable to load this module. Select its tab to try again.');
                }
            });
        } else if (entry.ready && addressChanged) {
            // Navigate within the existing Vue application instead of reloading its document.
            entry.view.webContents.send(`${channel}:navigate`, relative);
        }

        arrange(workspace);
        publish(workspace);

        if (activate && entry.ready) entry.view.webContents.focus();

        return snapshot(workspace);
    }

    session.defaultSession.registerPreloadScript({
        id: 'escode-modules',
        type: 'frame',
        filePath: join(import.meta.dirname, '../preload/modules.cjs'),
    });

    ipcMain.handle(`${channel}:attach`, (event, top, initialUrl = '/code', preloadModules = [], rightInset = 0) => {
        if (!trusted(event)) throw new Error('Module access is restricted to Escode.');

        const window = BrowserWindow.fromWebContents(event.sender);

        if (!window || window.webContents !== event.sender) throw new Error('Only the app window can host modules.');
        if (!Number.isFinite(top) || top < 0 || top > 300) throw new Error('Invalid module position.');
        if (!Number.isFinite(rightInset) || rightInset < 0) throw new Error('Invalid module width.');
        if (!Array.isArray(preloadModules) || preloadModules.some((module) => !modules.has(module))) {
            throw new Error('Unknown Escode module.');
        }

        let workspace = workspaces.get(window.id);

        if (!workspace) {
            const windowId = window.id;
            const contentsId = event.sender.id;
            workspace = {
                window,
                top,
                rightInset,
                views: new Map(),
                activeModule: null,
                windowId: new URL(event.sender.getURL()).searchParams.get('_windowId'),
            };
            workspaces.set(window.id, workspace);
            owners.set(event.sender.id, workspace);
            guard(workspace, event.sender, 'home');
            event.sender.on('devtools-opened', () => redirectDevTools(workspace));
            window.on('resize', () => arrange(workspace));
            window.once('closed', () => {
                workspaces.delete(windowId);
                owners.delete(contentsId);

                for (const { view } of workspace.views.values()) {
                    if (!view.webContents.isDestroyed()) view.webContents.close();
                }

                workspace.views.clear();
            });
        }

        workspace.top = top;
        workspace.rightInset = rightInset;

        if (!workspace.activeModule) {
            const target = destination(initialUrl);
            open(workspace, target.module, initialUrl);
        }

        for (const module of preloadModules) {
            if (!workspace.views.has(module)) open(workspace, module, undefined, false);
        }

        redirectDevTools(workspace);
        arrange(workspace);

        return snapshot(workspace);
    });

    ipcMain.handle(`${channel}:open`, (event, module, url) => {
        if (!trusted(event) || !owners.has(event.sender.id)) throw new Error('Module access is restricted to Escode.');

        return open(owners.get(event.sender.id), module, url);
    });

    ipcMain.handle(`${channel}:navigate`, (event, url) => {
        if (!trusted(event) || !owners.has(event.sender.id)) throw new Error('Module access is restricted to Escode.');

        return navigate(owners.get(event.sender.id), url);
    });

    ipcMain.on(`${channel}:native-event`, (event, payload) => {
        if (!trusted(event)) return;

        const workspace = owners.get(event.sender.id);

        if (!workspace || workspace.window.webContents !== event.sender) return;

        for (const { view } of workspace.views.values()) {
            if (!view.webContents.isDestroyed()) view.webContents.send('native-event', payload);
        }
    });
}
