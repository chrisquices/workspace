import { createApp, nextTick } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App.vue';
import { ctx } from '../src/model';
let cleanup: (() => void) | undefined;
afterEach(() => {
    cleanup?.();
    cleanup = undefined;
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});
async function settle() {
    await nextTick();
    await new Promise(resolve => setTimeout(resolve, 0));
    await nextTick();
}
function button(label: string) {
    const element = [...document.querySelectorAll('button')].find(item => item.textContent?.trim() === label);

    if (!element) {
        throw new Error(`Button not found: ${label}`);
    }

    return element;
}
function input(id: string, value: string) {
    const element = document.getElementById(id) as HTMLInputElement;
    element.value = value;
    element.dispatchEvent(new Event('input', { bubbles: true }));
}
function pointer(element: Element, type: string, x: number, y: number) {
    element.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true }));
}
function mount() {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        x: 0, y: 0, left: 0, top: 0, right: 900, bottom: 700, width: 900, height: 700, toJSON() {
            return {};
        }
    });
    document.body.innerHTML = '<div id="app"></div>';
    const app = createApp(App);
    const errors: unknown[] = [];
    app.config.errorHandler = error => errors.push(error);
    app.mount('#app');
    cleanup = () => app.unmount();

    if (errors.length) {
        throw errors[0];
    }

    return errors;
}
describe('mounted editor workflow', () => {
    it('dismisses the open menu with Escape while its heading has focus without changing artwork', async () => {
        const errors = mount();
        button('New Project').click();
        await settle();
        input('dialog-width', '8');
        input('dialog-height', '8');
        button('Create').click();
        await settle();
        const trigger = [...document.querySelectorAll('[role="menuitem"]')].find(item => item.textContent === 'View') as HTMLElement;
        trigger.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true, cancelable: true}));
        await settle();
        expect(document.querySelector('[role="menu"]')).not.toBeNull();
        trigger.focus();

        trigger.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
        await settle();

        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(document.querySelector('[role="menu"]')).toBeNull();
        expect([...ctx(document.querySelector('.image-canvas') as HTMLCanvasElement).getImageData(4, 4, 1, 1).data]).toEqual([255, 255, 255, 255]);
        expect(errors).toEqual([]);
    });
    it('creates a raster mask from the selection and prevents the Add button from overwriting it', async () => {
        const errors = mount();
        button('New Project').click();
        await settle();
        input('dialog-width', '32');
        input('dialog-height', '24');
        await settle();
        button('Create').click();
        await settle();
        button('Rectangle Select (M)').click();
        await settle();
        const viewport = document.querySelector('.viewport')!;
        pointer(viewport, 'pointerdown', 442, 344);
        pointer(viewport, 'pointermove', 458, 356);
        pointer(viewport, 'pointerup', 458, 356);
        await settle();

        button('Add Raster Mask').click();
        await settle();

        const surface = document.querySelector('.image-canvas') as HTMLCanvasElement;
        expect([...ctx(surface).getImageData(16, 12, 1, 1).data]).toEqual([255, 255, 255, 255]);
        expect(ctx(surface).getImageData(2, 2, 1, 1).data[3]).toBe(0);
        expect(button('Add Raster Mask').disabled).toBe(true);
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, altKey: true, bubbles: true, cancelable: true }));
        await settle();
        expect(ctx(surface).getImageData(2, 2, 1, 1).data[3]).toBe(255);
        expect(button('Add Raster Mask').disabled).toBe(false);
        expect(errors).toEqual([]);
    });
    it('creates a document through the real dialog, paints on canvas, undoes, redoes and saves', async () => {
        const errors = mount();
        button('New Project').click();
        await settle();
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        input('dialog-name', 'Workflow');
        input('dialog-width', '32');
        input('dialog-height', '24');
        await settle();
        button('Create').click();
        await settle();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
        const surface = document.querySelector('.image-canvas') as HTMLCanvasElement;
        expect(surface.width).toBe(32);
        expect(surface.height).toBe(24);
        button('Brush Tool (B)').click();
        await settle();
        const sizeInput = document.getElementById('brush-size') as HTMLInputElement;
        sizeInput.focus();
        input('brush-size', '20');
        const viewport = document.querySelector('.viewport')!;
        pointer(viewport, 'pointerdown', 450, 350);
        expect(document.activeElement).toBe(viewport);
        pointer(viewport, 'pointermove', 455, 350);
        pointer(viewport, 'pointerup', 455, 350);
        await settle();
        expect([...ctx(surface).getImageData(16, 12, 1, 1).data]).toEqual([0, 0, 0, 255]);
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, altKey: true, bubbles: true, cancelable: true }));
        await settle();
        expect([...ctx(surface).getImageData(16, 12, 1, 1).data]).toEqual([255, 255, 255, 255]);
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }));
        await settle();
        expect([...ctx(surface).getImageData(16, 12, 1, 1).data]).toEqual([0, 0, 0, 255]);
        expect(errors).toEqual([]);
        const downloaded: {
            name: string;
            href: string;
        }[] = [];
        Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:local-export') });
        Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function(this: HTMLAnchorElement) {
            downloaded.push({ name: this.download, href: this.href });
        });
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true }));
        await settle();
        expect(downloaded).toEqual([{ name: 'Workflow.pea', href: 'blob:local-export' }]);
        expect(document.querySelector('.document-tab')?.textContent).not.toContain('*');
        expect(document.body.textContent).not.toContain('Account');
        expect(document.body.textContent).not.toContain('Premium');
    });
    it('provides functional menu keyboard navigation and opens the export dialog', async () => {
        const errors = mount();
        button('New Project').click();
        await settle();
        input('dialog-width', '8');
        input('dialog-height', '8');
        await settle();
        button('Create').click();
        await settle();
        const menu = [...document.querySelectorAll('[role="menuitem"]')].find(item => item.textContent === 'File') as HTMLElement;
        expect(menu).toBeDefined();
        menu.focus();
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
        await settle();
        const savePsd = [...document.querySelectorAll('[role="menuitem"]')].find(item => item.textContent?.includes('Save as PSD')) as HTMLElement;
        expect(savePsd).toBeDefined();
        savePsd.click();
        await settle();
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Save as PSD');
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('rasterized');
        expect(errors).toEqual([]);
    });
    it('keeps edits intact when cancelling the unsaved document dialog', async () => {
        mount();
        button('New Project').click();
        await settle();
        input('dialog-width', '4');
        input('dialog-height', '4');
        await settle();
        button('Create').click();
        await settle();
        button('Close New Project').click();
        await settle();
        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Unsaved Changes');
        button('Cancel').click();
        await settle();
        expect(document.querySelector('.image-canvas')).not.toBeNull();
    });
});
