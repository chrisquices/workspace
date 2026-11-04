import {createApp, markRaw} from 'vue';
import Playground from '#lumi/Playground.vue';
import {characters} from '#lumi/characters';
import {createLumi} from 'workspace-packages/ui-engines/lumi';
import {loadLumiPixiRenderer} from 'workspace-packages/ui-engines/lumi/pixi';
import type {LumiError, LumiState} from 'workspace-packages/ui-engines/lumi';

const element = document.querySelector<HTMLElement>('#lumi');
const status = document.querySelector<HTMLElement>('#status');
const playground = document.querySelector<HTMLElement>('#playground');

if (!element || !status || !playground) {
    throw new Error(`Lumi's host, status, and playground elements must exist.`);
}

status.hidden = true;
const colors = getComputedStyle(document.documentElement);
let initializedCharacter = false;
const lumi = createLumi({
    element: element,
    config: {
        renderer: loadLumiPixiRenderer,
        backgroundColor: colors.getPropertyValue('--lumi-background').trim(),
        characterColor: colors.getPropertyValue('--lumi-character').trim(),
        onError: handleError,
        onChange: initializeCharacter,
    },
});
const playgroundApp = createApp(Playground, {engine: markRaw(lumi), characters: markRaw(characters), reportError: handleError});
playgroundApp.mount(playground);

function initializeCharacter(state: LumiState): void {
    if (initializedCharacter || state.status !== 'ready' || state.width === 0 || state.height === 0) {
        return;
    }

    initializedCharacter = true;
    try {
        const character = characters.find(function (entry) {return entry.id === 'lumi';});

        if (!character) {
            throw new Error(`The default Lumi character is missing.`);
        }

        lumi.applyShape(character.instruction);
    } catch (error) {
        handleError({id: 'character-load-failed', message: error instanceof Error ? error.message : 'The default character could not load.', metadata: error});
    }
}

function handleError(error: LumiError): void {
    status!.textContent = error.message;
    status!.hidden = false;
    console.error(error.id, error.metadata);
}

function handlePageHide(event: PageTransitionEvent): void {
    if (!event.persisted) destroy();
}

function handleInteraction(event: MouseEvent): void {
    if (event.detail === 0) {
        lumi.bounce();
        return;
    }

    const bounds = element!.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;
    lumi.moveTo(
        (event.clientX - bounds.left) * element!.clientWidth / bounds.width,
        (event.clientY - bounds.top) * element!.clientHeight / bounds.height,
    );
}

function handleKeyboard(event: KeyboardEvent): void {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        return;
    }

    event.preventDefault();
    if (event.repeat) return;
    const state = lumi.getState();
    const horizontal = event.key === 'ArrowLeft' ? -120 : event.key === 'ArrowRight' ? 120 : 0;
    const vertical = event.key === 'ArrowUp' ? -120 : event.key === 'ArrowDown' ? 120 : 0;
    lumi.moveTo(state.x + horizontal, state.y + vertical);
}

function handlePointer(event: PointerEvent): void {
    if (!event.isPrimary) return;
    const bounds = element!.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;
    lumi.lookAt(
        (event.clientX - bounds.left) * element!.clientWidth / bounds.width,
        (event.clientY - bounds.top) * element!.clientHeight / bounds.height,
    );
}

function clearAttention(): void {
    lumi.clearAttention();
}

function handlePointerUp(event: PointerEvent): void {
    if (event.isPrimary && event.pointerType === 'touch') {
        clearAttention();
    }
}

function handlePointerLeave(event: PointerEvent): void {
    if (event.isPrimary) clearAttention();
}

function handleVisibilityChange(): void {
    if (document.hidden) clearAttention();
}

function syncColors(): void {
    lumi.config.backgroundColor = colors.getPropertyValue('--lumi-background').trim();
    lumi.config.characterColor = colors.getPropertyValue('--lumi-character').trim();
}

function destroy(): void {
    playgroundApp.unmount();
    element!.removeEventListener('click', handleInteraction);
    element!.removeEventListener('keydown', handleKeyboard);
    element!.removeEventListener('pointerenter', handlePointer);
    element!.removeEventListener('pointermove', handlePointer);
    element!.removeEventListener('pointerdown', handlePointer);
    element!.removeEventListener('pointerleave', handlePointerLeave);
    element!.removeEventListener('pointercancel', handlePointerLeave);
    element!.removeEventListener('pointerup', handlePointerUp);
    window.removeEventListener('blur', clearAttention);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    window.removeEventListener('pagehide', handlePageHide);
    import.meta.hot?.off('vite:afterUpdate', syncColors);
    lumi.destroy();
}

window.addEventListener('pagehide', handlePageHide);
element.addEventListener('click', handleInteraction);
element.addEventListener('keydown', handleKeyboard);
element.addEventListener('pointerenter', handlePointer);
element.addEventListener('pointermove', handlePointer);
element.addEventListener('pointerdown', handlePointer);
element.addEventListener('pointerleave', handlePointerLeave);
element.addEventListener('pointercancel', handlePointerLeave);
element.addEventListener('pointerup', handlePointerUp);
window.addEventListener('blur', clearAttention);
document.addEventListener('visibilitychange', handleVisibilityChange);
import.meta.hot?.on('vite:afterUpdate', syncColors);
import.meta.hot?.dispose(destroy);
