import {createApp, markRaw} from 'vue';
import Playground from '#lumi/Playground.vue';
import {characters} from '#lumi/characters';
import {createLumi} from 'workspace-packages/ui-engines/lumi';
import {loadLumiPixiRenderer} from 'workspace-packages/ui-engines/lumi/pixi';
import type {LumiError, LumiSceneState} from 'workspace-packages/ui-engines/lumi';

const element = document.querySelector<HTMLElement>('#lumi');
const status = document.querySelector<HTMLElement>('#status');
const playground = document.querySelector<HTMLElement>('#playground');

if (!element || !status || !playground) {
    throw new Error(`Lumi's host, status, and playground elements must exist.`);
}

status.hidden = true;
const colors = getComputedStyle(document.documentElement);
let initializedCharacters = false;
let selectedObjectId: string | null = null;
const lumi = createLumi({
    element: element,
    config: {
        renderer: loadLumiPixiRenderer,
        backgroundColor: colors.getPropertyValue('--lumi-background').trim(),
        characterColor: colors.getPropertyValue('--lumi-character').trim(),
        ground: true,
        onError: handleError,
        onChange: initializeCharacters,
    },
});
const playgroundApp = createApp(Playground, {engine: markRaw(lumi), characters: markRaw(characters), reportError: handleError, onSelectObject: selectObject});
playgroundApp.mount(playground);

function initializeCharacters(state: LumiSceneState): void {
    document.documentElement.dataset.lumiMode = state.mode;
    element!.setAttribute('aria-label', state.mode === 'void'
        ? 'Lumi scene. Click to move the selected object. Arrow keys move; Enter or Space bounces.'
        : 'Lumi companion overlay. Use the character cards to control movement.');
    element!.toggleAttribute('disabled', state.mode === 'companion');

    if (initializedCharacters || state.status !== 'ready' || state.hidden || state.width === 0 || state.height === 0) {
        return;
    }

    initializedCharacters = true;

    for (const [index, id] of ['lumi', 'kitdy'].entries()) {
        try {
            const character = characters.find(function (entry) {return entry.id === id;});

            if (!character) {
                throw new Error(`The ${id} character is missing.`);
            }

            lumi.addObject({id: `object-${index + 1}`, definition: character.instruction,
                x: state.width * (index === 0 ? 0.34 : 0.66), y: state.height * 0.64, layer: index});
        } catch (error) {
            handleError({id: 'character-load-failed', message: error instanceof Error ? error.message : 'The default character could not load.', metadata: error});
        }
    }
}

function selectObject(id: string | null): void {
    if (selectedObjectId !== id && selectedObjectId) {
        lumi.getObject(selectedObjectId)?.clearAttention();
    }

    selectedObjectId = id;
}

function getSelectedObject() {
    return selectedObjectId ? lumi.getObject(selectedObjectId) : null;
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
    if (lumi.getState().mode !== 'void') return;

    if (event.detail === 0) {
        getSelectedObject()?.bounce();
        return;
    }

    const bounds = element!.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;
    getSelectedObject()?.moveTo(
        (event.clientX - bounds.left) * element!.clientWidth / bounds.width,
        (event.clientY - bounds.top) * element!.clientHeight / bounds.height,
    );
}

function handleKeyboard(event: KeyboardEvent): void {
    if (lumi.getState().mode !== 'void') return;

    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        return;
    }

    event.preventDefault();
    if (event.repeat) return;
    const state = getSelectedObject()?.getState();
    if (!state) return;
    const horizontal = event.key === 'ArrowLeft' ? -120 : event.key === 'ArrowRight' ? 120 : 0;
    const vertical = event.key === 'ArrowUp' ? -120 : event.key === 'ArrowDown' ? 120 : 0;
    getSelectedObject()?.moveTo(state.x + horizontal, state.y + vertical);
}

function handlePointer(event: PointerEvent): void {
    if (!event.isPrimary) return;
    const bounds = element!.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;
    getSelectedObject()?.lookAt(
        (event.clientX - bounds.left) * element!.clientWidth / bounds.width,
        (event.clientY - bounds.top) * element!.clientHeight / bounds.height,
    );
}

function clearAttention(): void {
    getSelectedObject()?.clearAttention();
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
