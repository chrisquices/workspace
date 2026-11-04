import {createLumi} from 'workspace-packages/ui-engines/lumi';
import {loadLumiPixiRenderer} from 'workspace-packages/ui-engines/lumi/pixi';
import type {LumiError} from 'workspace-packages/ui-engines/lumi';

const element = document.querySelector<HTMLElement>('#lumi');
const status = document.querySelector<HTMLElement>('#status');

if (!element || !status) {
    throw new Error(`Lumi's host and status elements must exist.`);
}

status.hidden = true;
const colors = getComputedStyle(document.documentElement);
const lumi = createLumi({
    element: element,
    config: {
        renderer: loadLumiPixiRenderer,
        backgroundColor: colors.getPropertyValue('--lumi-background').trim(),
        characterColor: colors.getPropertyValue('--lumi-character').trim(),
        onError: handleError,
    },
});

function handleError(error: LumiError): void {
    status!.textContent = error.message;
    status!.hidden = false;
    console.error(error.id, error.metadata);
}

function handlePageHide(event: PageTransitionEvent): void {
    if (!event.persisted) destroy();
}

function syncColors(): void {
    lumi.config.backgroundColor = colors.getPropertyValue('--lumi-background').trim();
    lumi.config.characterColor = colors.getPropertyValue('--lumi-character').trim();
}

function destroy(): void {
    window.removeEventListener('pagehide', handlePageHide);
    import.meta.hot?.off('vite:afterUpdate', syncColors);
    lumi.destroy();
}

window.addEventListener('pagehide', handlePageHide);
import.meta.hot?.on('vite:afterUpdate', syncColors);
import.meta.hot?.dispose(destroy);
