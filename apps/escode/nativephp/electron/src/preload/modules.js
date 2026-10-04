import { contextBridge, ipcRenderer } from 'electron';

const channel = 'escode:modules';

if (process.isMainFrame && window.location.protocol === 'http:' && window.location.hostname === '127.0.0.1') {
    const module = process.argv.find((argument) => argument.startsWith('--escode-module='))?.split('=')[1] ?? null;
    function subscribe(event, listener) {
        const handler = (_event, value) => listener(value);
        ipcRenderer.on(`${channel}:${event}`, handler);

        return () => ipcRenderer.removeListener(`${channel}:${event}`, handler);
    }

    if (!module) {
        ipcRenderer.on('native-event', (_event, payload) => ipcRenderer.send(`${channel}:native-event`, payload));
    }

    contextBridge.exposeInMainWorld('escodeModules', {
        module,
        attach: (top, initialUrl, preloadModules, rightInset) =>
            ipcRenderer.invoke(`${channel}:attach`, top, initialUrl, preloadModules, rightInset),
        open: (name, url) => ipcRenderer.invoke(`${channel}:open`, name, url),
        navigate: (url) => ipcRenderer.invoke(`${channel}:navigate`, url),
        onState: (listener) => subscribe('state', listener),
        onNavigate: (listener) => subscribe('navigate', listener),
    });
}
