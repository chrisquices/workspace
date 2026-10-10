import { File as NodeFile } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { createApp, h, nextTick } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEditor } from '../src/editor';
import { canvas, composite, createLayer, ctx, addLayer, checkpoint } from '../src/model';
import { selectShape, selectionBounds } from '../src/pixels';
import { menus } from '../src/catalog';
import { exportProject, exportPsd, importFile, importProject, importPsd, pngBuffer } from '../src/formats';
let cleanup: (() => void) | undefined;
afterEach(() => {
    cleanup?.(); document.body.innerHTML = ''; vi.restoreAllMocks();
});
async function settle() {
    await nextTick(); await new Promise(resolve => setTimeout(resolve, 0)); await nextTick();
}
function solidBounds(surface: HTMLCanvasElement) {
    const context = ctx(surface), pixels = context.getImageData(0, 0, surface.width, surface.height);

    for (let index = 3; index < pixels.data.length; index += 4) {
        pixels.data[index] = pixels.data[index] >= 128 ? 255 : 0;
    }

    context.putImageData(pixels, 0, 0);

    return selectionBounds(surface);
}
async function editorFixture() {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({        
x: 0, y: 0, left: 0, top: 0, right: 900, bottom: 700, width: 900, height: 700, toJSON() {
            return {};
        }    
});
    document.body.innerHTML = '<div id="app"></div>';
    let editor!: ReturnType<typeof useEditor>;
    const app = createApp({        
setup() {
            editor = useEditor();

            return () => h('div', { ref: editor.viewport }, [h('canvas', { ref: editor.artCanvas }), h('canvas', { ref: editor.overlayCanvas })]);
        }    
});
    app.mount('#app'); cleanup = () => app.unmount(); editor.newDocumentDialog(); editor.values.width = 32; editor.values.height = 24; editor.values.background = 'transparent'; await editor.confirmDialog(); await settle();
    const event = (x: number, y: number) => ({ clientX: x + 434, clientY: y + 338, button: 0, currentTarget: editor.viewport.value, pointerId: 1, preventDefault() { } } as unknown as PointerEvent);

    return { editor, document: editor.documents.value[0], event };
}
describe('editor commands and gestures', () => {
    it.each([255, 4])('snaps the visible edge when artwork alpha is %s without being displaced by faint stray pixels', async alpha => {
        const { editor, document, event } = await editorFixture();
        const layer = document.layers[0];
        const context = ctx(layer.surface);
        context.fillStyle = `rgba(255,0,0,${alpha / 255})`;
        context.fillRect(8, 8, 8, 8);

        if (alpha === 255) {
            context.fillStyle = 'rgba(255,0,0,0.004)';
            context.fillRect(2, 8, 1, 1);
        }

        editor.options.autoSelect = false;

        editor.pointerDown(event(12, 12));
        editor.pointerMove(event(5, 12));
        editor.pointerUp();

        expect(layer.matrix[4]).toBe(-8);
    });
    it('snaps a masked child with a document-space mask to guides inside a transformed group', async () => {
        const { editor, document, event } = await editorFixture();
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        group.matrix = [2, 0, 0, 2, -12, -8];
        const child = createLayer(32, 24, 'Artwork', '#ff0000');
        child.matrix = [0.5, 0, 0, 0.5, 6, 4];
        child.mask = selectShape(32, 24, 'rectangle', [{x: 4, y: 4}, {x: 12, y: 12}]);
        child.maskMatrix = [0.5, 0, 0, 0.5, 6, 4];
        group.children.push(child);
        document.layers = [group];
        document.guides = [{axis: 'x', position: 20}];
        editor.selectLayer(child.id);
        editor.options.autoSelect = false;

        editor.pointerDown(event(6, 6));
        editor.pointerMove(event(21, 6));
        editor.pointerUp();

        expect(solidBounds(composite(document))).toEqual({x: 20, y: 4, width: 8, height: 8});
    });
    it('keeps artwork and its mask in place when moving it into a transformed group', async () => {
        const { editor, document } = await editorFixture();
        const layer = document.layers[0];
        layer.surface = canvas(32, 24, '#ff0000');
        layer.mask = selectShape(32, 24, 'rectangle', [{x: 2, y: 4}, {x: 10, y: 12}]);
        const group = createLayer(32, 24, 'Destination');
        group.kind = 'group';
        group.matrix = [2, 0, 0, 2, 8, 4];
        document.layers.push(group);
        checkpoint(document, 'Arrange');
        const before = pngBuffer(composite(document));

        editor.dropLayer({preventDefault() {}, shiftKey: true, dataTransfer: {getData: () => layer.id}} as unknown as DragEvent, group.id);

        expect(group.children).toHaveLength(1);
        expect(solidBounds(composite(document))).toEqual({x: 2, y: 4, width: 8, height: 8});
        expect(pngBuffer(composite(document))).toEqual(before);
        editor.execute('undo');
        expect(document.layers).toHaveLength(2);
        expect(pngBuffer(composite(document))).toEqual(before);
    });
    it('duplicates a group beside the original with independent child identities', async () => {
        const { editor, document } = await editorFixture();
        const group = createLayer(32, 24, 'Original');
        group.kind = 'group';
        const child = createLayer(32, 24, 'Child', '#ff0000');
        group.children.push(child);
        document.layers = [group];
        editor.selectLayer(group.id);

        editor.execute('duplicate');

        expect(document.layers).toHaveLength(2);
        expect(group.children).toHaveLength(1);
        expect(document.layers[1].children[0].id).not.toBe(child.id);
        expect(document.activeId).toBe(document.layers[1].id);
    });
    it('rotates a child around its visible center inside a nonuniformly scaled group', async () => {
        const { editor, document } = await editorFixture();
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        group.matrix = [2, 0, 0, 1, 0, 0];
        const child = createLayer(32, 24, 'Artwork');
        ctx(child.surface).fillRect(4, 8, 8, 4);
        group.children.push(child);
        document.layers = [group];
        editor.selectLayer(child.id);

        editor.execute('rotate-90');

        expect(solidBounds(composite(document))).toEqual({x: 14, y: 2, width: 4, height: 16});
    });
    it.each(['rasterize', 'merge-down'])('preserves visible pixels when applying %s inside a transformed group', async command => {
        const { editor, document } = await editorFixture();
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        group.matrix = [2, 0, 0, 2, 8, 4];
        const child = createLayer(32, 24, 'Artwork');
        child.matrix = [0.5, 0, 0, 0.5, -4, -2];
        ctx(child.surface).fillRect(2, 2, 7, 7);
        group.children.push(createLayer(32, 24, 'Empty'), child);
        document.layers = [group];
        editor.selectLayer(child.id);
        const before = [...ctx(composite(document)).getImageData(0, 0, 32, 24).data];

        editor.execute(command);

        expect([...ctx(composite(document)).getImageData(0, 0, 32, 24).data]).toEqual(before);
        expect(solidBounds(composite(document))).toEqual({x: 2, y: 2, width: 7, height: 7});
    });
    it('paints at document size and position inside a scaled group and undoes without changing its source', async () => {
        const { editor, document, event } = await editorFixture();
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        group.matrix = [2, 0, 0, 2, 0, 0];
        const child = createLayer(32, 24, 'Artwork');
        group.children.push(child);
        document.layers = [group];
        editor.selectLayer(child.id);
        editor.selectTool('pencil');
        editor.colors.foreground = '#ff0000';
        editor.options.size = 4;
        checkpoint(document, 'Arrange');
        const original = child.surface;

        editor.pointerDown(event(12, 10));
        editor.pointerUp();

        expect(solidBounds(composite(document))).toEqual({x: 10, y: 8, width: 4, height: 4});
        expect([...ctx(composite(document)).getImageData(12, 10, 1, 1).data]).toEqual([255, 0, 0, 255]);
        expect(selectionBounds(original)).toBeNull();
        editor.execute('undo');
        expect(selectionBounds(composite(document))).toBeNull();
    });
    it('filters only the selected document pixels inside a transformed group', async () => {
        const { editor, document } = await editorFixture();
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        group.matrix = [2, 0, 0, 2, 0, 0];
        const child = createLayer(32, 24, 'Artwork', '#ff0000');
        group.children.push(child);
        document.layers = [group];
        document.selection = selectShape(32, 24, 'rectangle', [{x: 10, y: 8}, {x: 14, y: 12}]);
        editor.selectLayer(child.id);

        editor.execute('invert');

        expect([...ctx(composite(document)).getImageData(12, 10, 1, 1).data]).toEqual([0, 255, 255, 255]);
        expect([...ctx(composite(document)).getImageData(24, 20, 1, 1).data]).toEqual([255, 0, 0, 255]);
    });
    it('moves selected pixels in a transformed group by document pixels', async () => {
        const { editor, document } = await editorFixture();
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        group.matrix = [2, 0, 0, 2, 0, 0];
        const child = createLayer(32, 24, 'Artwork', '#ff0000');
        group.children.push(child);
        document.layers = [group];
        document.selection = selectShape(32, 24, 'rectangle', [{x: 4, y: 4}, {x: 8, y: 8}]);
        editor.selectLayer(child.id);

        window.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight', shiftKey: true}));

        expect([...ctx(composite(document)).getImageData(5, 5, 1, 1).data]).toEqual([0, 0, 0, 0]);
        expect([...ctx(composite(document)).getImageData(15, 5, 1, 1).data]).toEqual([255, 0, 0, 255]);
        expect(selectionBounds(document.selection!)).toEqual({x: 14, y: 4, width: 4, height: 4});
    });
    it('creates a shape at the drawn coordinates inside a scaled group', async () => {
        const { editor, document, event } = await editorFixture();
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        group.matrix = [2, 0, 0, 2, 8, 4];
        document.layers = [group];
        editor.selectLayer(group.id);
        editor.selectTool('rectangle');
        editor.options.strokeWidth = 0;
        editor.snap.value = false;

        editor.pointerDown(event(4, 4));
        editor.pointerMove(event(12, 12));
        editor.pointerUp();

        expect(group.children).toHaveLength(1);
        expect(solidBounds(composite(document))).toEqual({x: 4, y: 4, width: 8, height: 8});
    });
    it('copies a transformed child into a different container at its visible document position', async () => {
        const { editor, document } = await editorFixture();
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        group.matrix = [2, 0, 0, 2, 0, 0];
        const child = createLayer(32, 24, 'Artwork');
        ctx(child.surface).fillRect(2, 2, 4, 4);
        group.children.push(child);
        document.layers = [group];
        editor.selectLayer(child.id);
        const before = pngBuffer(composite(document));

        editor.execute('copy');
        const outside = createLayer(32, 24, 'Outside');
        document.layers.push(outside);
        editor.selectLayer(outside.id);
        editor.execute('paste');
        child.visible = false;

        expect(document.layers).toHaveLength(3);
        expect(pngBuffer(composite(document))).toEqual(before);
    });
    it('creates and paints a child mask using the document selection and cursor coordinates', async () => {
        const { editor, document, event } = await editorFixture();
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        group.matrix = [2, 0, 0, 2, 0, 0];
        const child = createLayer(32, 24, 'Artwork', '#ff0000');
        group.children.push(child);
        document.layers = [group];
        document.selection = selectShape(32, 24, 'rectangle', [{x: 8, y: 8}, {x: 24, y: 24}]);
        editor.selectLayer(child.id);
        editor.execute('mask-selection');
        editor.execute('deselect');
        editor.selectTool('pencil');
        editor.options.size = 8;

        editor.pointerDown(event(16, 16));
        editor.pointerUp();

        expect(solidBounds(composite(document))).toEqual({x: 8, y: 8, width: 16, height: 16});
        expect(ctx(composite(document)).getImageData(16, 16, 1, 1).data[3]).toBe(0);
        expect(ctx(composite(document)).getImageData(10, 10, 1, 1).data[3]).toBe(255);
    });
    it.each(['hidden', 'transparent', 'masked', 'collapsed', 'transformed', 'clipped'])('auto-selects only visible artwork in a %s group', async state => {
        const { editor, document, event } = await editorFixture();
        const background = document.layers[0];
        background.surface = canvas(32, 24, '#ffffff');
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        const child = createLayer(32, 24, 'Artwork');
        ctx(child.surface).fillRect(2, 2, 4, 4);
        group.children.push(child);
        document.layers.push(group);

        if (state === 'hidden') group.visible = false;
        if (state === 'transparent') group.opacity = 0;
        if (state === 'masked') group.mask = canvas(32, 24);
        if (state === 'collapsed') group.expanded = false;
        if (state === 'transformed') group.matrix = [2, 0, 0, 2, 6, 4];
        if (state === 'clipped') {
            child.clipping = true;
            group.children.unshift(createLayer(32, 24, 'Empty base'));
        }

        editor.selectLayer(background.id);

        editor.pointerDown(event(state === 'transformed' ? 12 : 4, state === 'transformed' ? 10 : 4));
        editor.pointerUp();

        expect(document.activeId).toBe(['collapsed', 'transformed'].includes(state) ? child.id : background.id);

        if (state === 'collapsed') expect(editor.rows.value.some(row => row.layer.id === child.id)).toBe(true);
    });
    it('moves a nested child by document pixels and preserves linked masks through undo', async () => {
        const { editor, document, event } = await editorFixture();
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        group.matrix = [2, 0, 0, 2, 0, 0];
        const child = createLayer(32, 24, 'Artwork', '#ff0000');
        child.mask = selectShape(32, 24, 'rectangle', [{x: 2, y: 2}, {x: 6, y: 6}]);
        group.children.push(child);
        document.layers = [group];
        editor.selectLayer(child.id);
        editor.options.autoSelect = false;
        editor.snap.value = false;
        checkpoint(document, 'Arrange');

        window.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowRight', shiftKey: true}));
        editor.pointerDown(event(16, 6));
        editor.pointerMove(event(18, 10));
        editor.pointerUp();

        expect(solidBounds(composite(document))).toEqual({x: 16, y: 8, width: 8, height: 8});
        editor.execute('undo');
        expect(solidBounds(composite(document))).toEqual({x: 14, y: 4, width: 8, height: 8});
        editor.execute('undo');
        expect(solidBounds(composite(document))).toEqual({x: 4, y: 4, width: 8, height: 8});
    });
    it('snaps a transformed child to the document edge using its visible bounds', async () => {
        const { editor, document, event } = await editorFixture();
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        group.matrix = [1, 0, 0, 1, 8, 4];
        const child = createLayer(32, 24, 'Artwork');
        ctx(child.surface).fillRect(2, 4, 4, 4);
        group.children.push(child);
        document.layers = [group];
        editor.selectLayer(child.id);
        editor.options.autoSelect = false;

        editor.pointerDown(event(12, 10));
        editor.pointerMove(event(3, 10));
        editor.pointerUp();

        expect(solidBounds(composite(document))).toEqual({x: 0, y: 8, width: 4, height: 4});
    });
    it('transforms a child in document coordinates and restores its matrix on cancel', async () => {
        const { editor, document } = await editorFixture();
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        group.matrix = [2, 0, 0, 2, 0, 0];
        const child = createLayer(32, 24, 'Artwork');
        ctx(child.surface).fillRect(2, 2, 4, 4);
        group.children.push(child);
        document.layers = [group];
        editor.selectLayer(child.id);

        editor.execute('transform');
        editor.setTransform('x', editor.transform.x + 6);
        expect(solidBounds(composite(document))).toEqual({x: 10, y: 4, width: 8, height: 8});
        editor.cancelTransform();
        expect(solidBounds(composite(document))).toEqual({x: 4, y: 4, width: 8, height: 8});
    });
    it('edits a path point at its visible position inside a transformed group', async () => {
        const { editor, document, event } = await editorFixture();
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        group.matrix = [2, 0, 0, 2, 8, 4];
        const child = createLayer(32, 24, 'Path');
        child.kind = 'shape';
        child.vector = {kind: 'path', points: [{x: 2, y: 2}, {x: 6, y: 2}, {x: 6, y: 6}], closed: true, fill: '#ff0000', stroke: '#000000', strokeWidth: 0};
        group.children.push(child);
        document.layers = [group];
        editor.selectLayer(child.id);
        editor.selectTool('path-select');
        editor.snap.value = false;
        checkpoint(document, 'Arrange');

        editor.pointerDown(event(12, 8));
        editor.pointerMove(event(16, 12));
        editor.pointerUp();

        expect(editor.error.value).toBe('');
        expect(child.vector.points[0]).toEqual({x: 4, y: 4});
        editor.execute('undo');
        expect(document.layers[0].children[0].vector?.points[0]).toEqual({x: 2, y: 2});
    });
    it('keeps child geometry and its mask in place when ungrouping a transformed group', async () => {
        const { editor, document } = await editorFixture();
        const group = createLayer(32, 24, 'Group');
        group.kind = 'group';
        group.matrix = [2, 0, 0, 2, 4, 2];
        const child = createLayer(32, 24, 'Artwork', '#ff0000');
        child.mask = selectShape(32, 24, 'rectangle', [{x: 2, y: 2}, {x: 6, y: 6}]);
        group.children.push(child);
        document.layers = [group];
        editor.selectLayer(group.id);
        checkpoint(document, 'Arrange');

        editor.execute('ungroup');

        expect(document.layers).toHaveLength(1);
        expect(solidBounds(composite(document))).toEqual({x: 8, y: 6, width: 8, height: 8});
        editor.execute('undo');
        expect(document.layers[0].kind).toBe('group');
        expect(solidBounds(composite(document))).toEqual({x: 8, y: 6, width: 8, height: 8});
    });
    it.each(['marquee', 'ellipse-select', 'lasso', 'polygon-select', 'wand'])('nudges only the selection outline with %s, even on a locked layer', async tool => {
        const { editor, document } = await editorFixture();
        const layer = document.layers[0];
        layer.surface = canvas(32, 24, '#ff0000');
        layer.locked = true;
        document.selection = selectShape(32, 24, 'rectangle', [{ x: 2, y: 3 }, { x: 8, y: 9 }]);
        checkpoint(document, 'Arrange');
        editor.selectTool(tool);

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true }));
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));

        expect(editor.error.value).toBe('');
        expect(selectionBounds(document.selection!)).toEqual({ x: 12, y: 4, width: 6, height: 6 });
        expect(layer.matrix).toEqual([1, 0, 0, 1, 0, 0]);
        expect(selectionBounds(composite(document))).toEqual({ x: 0, y: 0, width: 32, height: 24 });
        expect(document.history.at(-1)?.label).toBe('Move Selection');
        editor.execute('undo');
        expect(selectionBounds(document.selection!)).toEqual({ x: 12, y: 3, width: 6, height: 6 });
        editor.execute('undo');
        expect(selectionBounds(document.selection!)).toEqual({ x: 2, y: 3, width: 6, height: 6 });
    });
    it.each(['marquee', 'ellipse-select', 'lasso', 'polygon-select', 'wand'])('drags the existing selection outline with %s without editing locked artwork', async tool => {
        const { editor, document, event } = await editorFixture();
        const layer = document.layers[0];
        layer.surface = canvas(32, 24, '#ff0000');
        layer.locked = true;
        document.selection = selectShape(32, 24, 'rectangle', [{ x: 2, y: 3 }, { x: 8, y: 9 }]);
        checkpoint(document, 'Arrange');
        editor.selectTool(tool);
        const before = pngBuffer(composite(document));

        editor.pointerDown(event(4, 5));
        editor.pointerMove(event(12, 8));
        editor.pointerUp();

        expect(editor.error.value).toBe('');
        expect(selectionBounds(document.selection!)).toEqual({ x: 10, y: 6, width: 6, height: 6 });
        expect(pngBuffer(composite(document))).toEqual(before);
        expect(document.history.at(-1)?.label).toBe('Move Selection');
        editor.execute('undo');
        expect(selectionBounds(document.selection!)).toEqual({ x: 2, y: 3, width: 6, height: 6 });
    });
    it('starts a new selection outside the outline and respects subtract mode inside it', async () => {
        const { editor, document, event } = await editorFixture();
        document.selection = selectShape(32, 24, 'rectangle', [{ x: 2, y: 3 }, { x: 8, y: 9 }]);
        editor.selectTool('marquee');

        editor.pointerDown(event(10, 5));
        editor.pointerMove(event(20, 15));
        editor.pointerUp();
        expect(selectionBounds(document.selection!)).toEqual({ x: 10, y: 5, width: 10, height: 10 });
        editor.pointerDown({ ...event(12, 7), altKey: true });
        editor.pointerMove({ ...event(16, 11), altKey: true });
        editor.pointerUp();

        expect(ctx(document.selection!).getImageData(13, 8, 1, 1).data[3]).toBe(0);
        expect(ctx(document.selection!).getImageData(11, 6, 1, 1).data[3]).toBe(255);
    });
    it('nudges selected pixels with Move and preserves unselected pixels through undo', async () => {
        const { editor, document } = await editorFixture();
        document.layers[0].surface = canvas(32, 24, '#ff0000');
        ctx(document.layers[0].surface).fillStyle = '#0000ff';
        ctx(document.layers[0].surface).fillRect(20, 0, 12, 24);
        document.selection = selectShape(32, 24, 'rectangle', [{ x: 2, y: 3 }, { x: 8, y: 9 }]);
        checkpoint(document, 'Arrange');
        editor.selectTool('move');
        const before = pngBuffer(composite(document));

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true }));

        expect(selectionBounds(document.selection!)).toEqual({ x: 12, y: 3, width: 6, height: 6 });
        expect([...ctx(composite(document)).getImageData(3, 4, 1, 1).data]).toEqual([0, 0, 0, 0]);
        expect([...ctx(composite(document)).getImageData(13, 4, 1, 1).data]).toEqual([255, 0, 0, 255]);
        expect([...ctx(composite(document)).getImageData(21, 4, 1, 1).data]).toEqual([0, 0, 255, 255]);
        editor.execute('undo');
        expect(pngBuffer(composite(document))).toEqual(before);
        expect(selectionBounds(document.selection!)).toEqual({ x: 2, y: 3, width: 6, height: 6 });
    });
    it('rejects moving selected pixels on a locked layer without changing history', async () => {
        const { editor, document } = await editorFixture();
        document.layers[0].locked = true;
        document.selection = canvas(32, 24, '#ffffff');
        const entries = document.history.length;
        editor.selectTool('move');

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));

        expect(editor.error.value).toContain('Unlock');
        expect(document.history).toHaveLength(entries);
        expect(selectionBounds(document.selection!)).toEqual({ x: 0, y: 0, width: 32, height: 24 });
    });
    it.each([false, true])('moves the mask target without translating artwork when a selection is %s', async selected => {
        const { editor, document, event } = await editorFixture();
        const layer = document.layers[0];
        layer.surface = canvas(32, 24, '#ff0000');
        layer.mask = canvas(32, 24);
        ctx(layer.mask).fillRect(2, 3, 6, 6);
        ctx(layer.mask).fillRect(22, 15, 4, 4);

        if (selected) {
            document.selection = selectShape(32, 24, 'rectangle', [{ x: 2, y: 3 }, { x: 8, y: 9 }]);
        }

        checkpoint(document, 'Arrange');
        editor.selectTool('move');
        editor.selectLayer(layer.id, true);
        editor.snap.value = false;
        const before = pngBuffer(layer.surface);

        editor.pointerDown(event(4, 5));
        editor.pointerMove(event(8, 5));
        editor.pointerUp();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));

        expect(editor.maskEditing.value).toBe(true);
        expect(layer.matrix).toEqual([1, 0, 0, 1, 0, 0]);
        expect(pngBuffer(layer.surface)).toEqual(before);
        expect(ctx(layer.mask!).getImageData(3, 4, 1, 1).data[3]).toBe(0);
        expect(ctx(layer.mask!).getImageData(7, 5, 1, 1).data[3]).toBe(255);
        expect(ctx(layer.mask!).getImageData(23, 16, 1, 1).data[3]).toBe(selected ? 255 : 0);
    });
    it('moves Quick Mask with Move and arrow keys without modifying a locked layer', async () => {
        const { editor, document, event } = await editorFixture();
        const layer = document.layers[0];
        layer.surface = canvas(32, 24, '#ff0000');
        layer.locked = true;
        document.selection = selectShape(32, 24, 'rectangle', [{ x: 2, y: 3 }, { x: 8, y: 9 }]);
        checkpoint(document, 'Arrange');
        editor.execute('quick-mask');
        editor.selectTool('move');
        const before = pngBuffer(composite(document));

        editor.pointerDown(event(4, 5));
        editor.pointerMove(event(8, 5));
        editor.pointerUp();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));

        expect(editor.error.value).toBe('');
        expect(selectionBounds(document.selection!)).toEqual({ x: 6, y: 4, width: 6, height: 6 });
        expect(pngBuffer(composite(document))).toEqual(before);
    });
    it('leaves partially selected pixels and history unchanged after a Move click or a returned drag', async () => {
        const { editor, document, event } = await editorFixture();
        document.layers[0].surface = canvas(32, 24, '#ff000080');
        document.selection = canvas(32, 24, '#ffffff80');
        checkpoint(document, 'Arrange');
        editor.selectTool('move');
        editor.snap.value = false;
        const before = pngBuffer(composite(document)), entries = document.history.length;

        editor.pointerDown(event(4, 5));
        editor.pointerUp();
        expect(pngBuffer(composite(document))).toEqual(before);
        expect(document.history).toHaveLength(entries);
        editor.pointerDown(event(4, 5));
        editor.pointerMove(event(8, 5));
        editor.pointerMove(event(4, 5));
        editor.pointerUp();
        expect(pngBuffer(composite(document))).toEqual(before);
        expect(document.history).toHaveLength(entries);
    });
    it.each([
        { width: 64, height: 48, scale: 0.5, x: 0, y: 0 },
        { width: 32, height: 96, scale: 0.25, x: 12, y: 0 },
        { width: 8, height: 4, scale: 1, x: 12, y: 10 },
    ])('places a $width × $height PNG centered at $scale scale while retaining all original pixels', async ({ width, height, scale, x, y }) => {
        const { editor, document } = await editorFixture();
        const source = canvas(width, height, '#ff0000');
        ctx(source).fillStyle = '#0000ff';
        ctx(source).fillRect(width / 2, height / 2, width / 2, height / 2);
        const bytes = pngBuffer(source);
        const file = new NodeFile([new Uint8Array(bytes)], 'Placed image.png', { type: 'image/png' });
        const entries = document.history.length;

        await editor.openFiles([file as unknown as File], true);

        expect(editor.error.value).toBe('');
        expect(editor.documents.value).toHaveLength(1);
        const layer = document.layers.at(-1)!;
        expect(layer.matrix).toEqual([scale, 0, 0, scale, x, y]);
        expect([layer.surface.width, layer.surface.height]).toEqual([width, height]);
        expect([...ctx(layer.surface).getImageData(width - 1, height - 1, 1, 1).data]).toEqual([0, 0, 255, 255]);
        expect(selectionBounds(composite(document))).toEqual({ x, y, width: width * scale, height: height * scale });
        const reloaded = importProject(exportProject(document));
        expect(reloaded.layers.at(-1)!.matrix).toEqual(layer.matrix);
        expect(pngBuffer(reloaded.layers.at(-1)!.surface)).toEqual(bytes);
        expect(await file.arrayBuffer()).toEqual(bytes);
        expect(document.history).toHaveLength(entries + 1);
        editor.execute('undo');
        expect(document.layers).toHaveLength(1);
        expect(selectionBounds(composite(document))).toBeNull();
    });
    it('opens and places the local QA image with lossless source retention and a matching PSD composite', async () => {
        const { editor } = await editorFixture();
        const bytes = process.env.PHOTOPEA_QA_IMAGE ? readFileSync(process.env.PHOTOPEA_QA_IMAGE) : new Uint8Array(pngBuffer(canvas(80, 120, '#cc8844')));
        const file = new NodeFile([bytes], 'Local QA.png', { type: 'image/png' });
        const source = await importFile(file as unknown as File);

        await editor.openFiles([file as unknown as File]);
        expect([editor.current.value!.width, editor.current.value!.height]).toEqual([source.width, source.height]);
        expect(pngBuffer(composite(editor.documents.value.at(-1)!))).toEqual(pngBuffer(composite(source)));
        editor.newDocumentDialog();
        editor.values.width = 800;
        editor.values.height = 600;
        editor.values.background = 'transparent';
        await editor.confirmDialog();
        await editor.openFiles([file as unknown as File], true);

        const placed = editor.documents.value.at(-1)!;
        expect([placed.width, placed.height]).toEqual([800, 600]);
        expect(pngBuffer(placed.layers.at(-1)!.surface)).toEqual(pngBuffer(composite(source)));
        expect(pngBuffer(composite(importPsd(exportPsd(placed), 'Reloaded')))).toEqual(pngBuffer(composite(placed)));
        expect(pngBuffer(importProject(exportProject(placed)).layers.at(-1)!.surface)).toEqual(pngBuffer(composite(source)));
        expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array(bytes));
    }, 30000);
    it.each([
        { name: 'top left', from: [8, 8], to: [4, 4], bounds: { x: 4, y: 4, width: 12, height: 12 } },
        { name: 'top', from: [12, 8], to: [12, 4], bounds: { x: 8, y: 4, width: 8, height: 12 } },
        { name: 'top right', from: [16, 8], to: [20, 4], bounds: { x: 8, y: 4, width: 12, height: 12 } },
        { name: 'right', from: [16, 12], to: [20, 12], bounds: { x: 8, y: 8, width: 12, height: 8 } },
        { name: 'bottom right', from: [16, 16], to: [20, 20], bounds: { x: 8, y: 8, width: 12, height: 12 } },
        { name: 'bottom', from: [12, 16], to: [12, 20], bounds: { x: 8, y: 8, width: 8, height: 12 } },
        { name: 'bottom left', from: [8, 16], to: [4, 20], bounds: { x: 4, y: 8, width: 12, height: 12 } },
        { name: 'left', from: [8, 12], to: [4, 12], bounds: { x: 4, y: 8, width: 12, height: 8 } },
    ])('anchors the opposite side when resizing the $name transform handle', async ({ from, to, bounds }) => {
        const { editor, document, event } = await editorFixture();
        ctx(document.layers[0].surface).fillRect(8, 8, 8, 8);
        checkpoint(document, 'Arrange');
        const entries = document.history.length;
        editor.execute('transform');

        editor.pointerDown(event(from[0], from[1]));
        editor.pointerMove(event(to[0], to[1]));
        editor.pointerUp();

        expect(solidBounds(composite(document))).toEqual(bounds);
        expect(document.history).toHaveLength(entries);
        editor.applyTransform();
        expect(document.history).toHaveLength(entries + 1);
        editor.execute('undo');
        expect(selectionBounds(composite(document))).toEqual({ x: 8, y: 8, width: 8, height: 8 });
    });
    it('tracks rotated handles through consecutive resizing and restores the original on cancel', async () => {
        const { editor, document, event } = await editorFixture();
        const layer = document.layers[0];
        ctx(layer.surface).fillRect(8, 8, 8, 4);
        editor.execute('transform');
        editor.setTransform('angle', 90);

        editor.pointerDown(event(10, 14));
        editor.pointerMove(event(8, 18));
        editor.pointerUp();
        editor.pointerDown(event(8, 18));
        editor.pointerMove(event(6, 22));
        editor.pointerUp();

        expect(editor.transform.width).toBeCloseTo(200);
        expect(editor.transform.height).toBeCloseTo(200);
        expect(solidBounds(composite(document))).toEqual({ x: 6, y: 6, width: 8, height: 16 });
        editor.cancelTransform();
        expect(layer.matrix).toEqual([1, 0, 0, 1, 0, 0]);
        expect(selectionBounds(composite(document))).toEqual({ x: 8, y: 8, width: 8, height: 4 });
        expect(document.history).toHaveLength(1);
    });
    it('scales around the center with Alt and preserves the aspect ratio with Shift on a side handle', async () => {
        const { editor, document, event } = await editorFixture();
        ctx(document.layers[0].surface).fillRect(8, 8, 8, 4);
        editor.execute('transform');

        editor.pointerDown(event(16, 10));
        editor.pointerMove({ ...event(20, 10), altKey: true, shiftKey: true });
        editor.pointerUp();

        expect(solidBounds(composite(document))).toEqual({ x: 4, y: 6, width: 16, height: 8 });
        expect(editor.transform.width).toBe(200);
        expect(editor.transform.height).toBe(200);
    });
    it('rotates by dragging outside the transform box and keeps its center fixed', async () => {
        const { editor, document, event } = await editorFixture();
        ctx(document.layers[0].surface).fillRect(8, 8, 8, 4);
        editor.execute('transform');

        editor.pointerDown(event(32, 10));
        editor.pointerMove(event(12, 30));
        editor.pointerUp();

        expect(editor.transform.angle).toBeCloseTo(90);
        expect(selectionBounds(composite(document))).toEqual({ x: 10, y: 6, width: 4, height: 8 });
    });
    it('moves a transform without invoking the previously selected text tool', async () => {
        const { editor, document, event } = await editorFixture();
        document.layers[0].surface = canvas(32, 24, '#ff0000');
        editor.selectTool('text');
        editor.execute('transform');

        editor.pointerDown(event(16, 12));
        editor.pointerMove(event(18, 13));
        editor.pointerUp();

        expect(editor.dialog.value).toBeNull();
        expect(document.layers[0].matrix).toEqual([1, 0, 0, 1, 2, 1]);
        expect(document.layers).toHaveLength(1);
    });
    it('rejects zero transform scale and singular skew without damaging the preview', async () => {
        const { editor, document } = await editorFixture();
        document.layers[0].surface = canvas(32, 24, '#ff0000');
        editor.execute('transform');

        editor.setTransform('width', 0);
        expect(editor.error.value).toContain('nonzero');
        editor.setTransform('skew', 90);
        expect(editor.error.value).toContain('skew angle');
        expect(document.layers[0].matrix).toEqual([1, 0, 0, 1, 0, 0]);
        editor.setTransform('width', 50);
        expect(editor.error.value).toBe('');
        expect(selectionBounds(composite(document))).toEqual({ x: 8, y: 0, width: 16, height: 24 });
    });
    it('keeps the transform attached to its layer and makes keyboard nudges cancellable', async () => {
        const { editor, document } = await editorFixture();
        const first = document.layers[0], second = createLayer(32, 24, 'Second', '#ff0000');
        addLayer(document, second);
        checkpoint(document, 'Second');
        editor.execute('transform');
        editor.setTransform('x', 3);
        const entries = document.history.length;

        editor.selectLayer(first.id);
        editor.historyTo(0);
        editor.execute('delete-layer');
        editor.toggleLock();
        editor.setOpacity(20);
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true }));

        expect(document.activeId).toBe(second.id);
        expect(second.locked).toBe(false);
        expect(second.opacity).toBe(1);
        expect(second.matrix).toEqual([1, 0, 0, 1, 13, 0]);
        expect(document.layers).toHaveLength(2);
        expect(document.history).toHaveLength(entries);
        editor.cancelTransform();
        expect(second.matrix).toEqual([1, 0, 0, 1, 0, 0]);
        expect(first.matrix).toEqual([1, 0, 0, 1, 0, 0]);
    });
    it('temporarily pans with Space and zooms with Ctrl+Space without painting or changing history', async () => {
        const { editor, document, event } = await editorFixture();
        editor.selectTool('brush');
        const entries = document.history.length;

        window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space' }));
        editor.pointerDown(event(12, 12));
        editor.pointerMove(event(42, 32));
        editor.pointerUp();
        window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space' }));

        expect(editor.navState.value).toMatchObject({ offsetX: 30, offsetY: 20, zoomPercent: 100 });
        expect(selectionBounds(composite(document))).toBeNull();
        expect(document.history).toHaveLength(entries);
        window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', ctrlKey: true }));
        editor.pointerDown(event(12, 12));
        editor.pointerUp();
        window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', code: 'Space' }));
        expect(editor.navState.value?.zoomPercent).toBe(125);
        expect(editor.tool.value).toBe('brush');
        expect(document.history).toHaveLength(entries);
    });
    it('moves a linked mask with keyboard nudges and restores both through undo', async () => {
        const { editor, document } = await editorFixture();
        const layer = document.layers[0];
        layer.surface = canvas(32, 24, '#ff0000');
        layer.mask = selectShape(32, 24, 'rectangle', [{ x: 0, y: 0 }, { x: 16, y: 24 }]);
        checkpoint(document, 'Arrange');

        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true }));

        expect(selectionBounds(composite(document))).toEqual({ x: 10, y: 0, width: 16, height: 24 });
        expect(selectionBounds(layer.mask!)).toEqual({ x: 10, y: 0, width: 16, height: 24 });
        editor.execute('undo');
        expect(document.layers[0].matrix).toEqual([1, 0, 0, 1, 0, 0]);
        expect(selectionBounds(document.layers[0].mask!)).toEqual({ x: 0, y: 0, width: 16, height: 24 });
    });
    it('moves a Shift-dropped layer into a group and restores its original container through undo', async () => {
        const { editor, document } = await editorFixture();
        const layer = document.layers[0];
        editor.execute('new-group');
        const group = document.layers[1];

        editor.dropLayer({ preventDefault() {}, shiftKey: true, dataTransfer: { getData: () => layer.id } } as unknown as DragEvent, group.id);

        expect(group.children).toEqual([layer]);
        expect(document.layers).toHaveLength(1);
        editor.execute('undo');
        expect(document.layers.map(item => item.id)).toEqual([layer.id, group.id]);
        expect(document.layers[1].children).toHaveLength(0);
    });
    it('keeps a skewed corner anchored when resizing and allows handles to cross for mirroring', async () => {
        const { editor, document, event } = await editorFixture();
        const layer = document.layers[0];
        ctx(layer.surface).fillRect(8, 8, 8, 4);
        editor.execute('transform');
        editor.setTransform('skew', 45);

        editor.pointerDown(event(18, 12));
        editor.pointerMove(event(22, 16));
        editor.pointerUp();

        const anchored = new DOMPoint(8, 8).matrixTransform(new DOMMatrix(layer.matrix));
        expect(anchored.x).toBeCloseTo(6);
        expect(anchored.y).toBeCloseTo(8);
        expect(editor.transform.width).toBeCloseTo(150);
        expect(editor.transform.height).toBeCloseTo(200);
        editor.cancelTransform();
        editor.execute('transform');
        editor.pointerDown(event(16, 10));
        editor.pointerMove(event(4, 10));
        editor.pointerUp();
        expect(editor.transform.width).toBe(-50);
        expect(solidBounds(composite(document))).toEqual({ x: 4, y: 8, width: 4, height: 4 });
    });
    it('continues view rotation from the previous gesture without changing artwork history', async () => {
        const {editor, document, event} = await editorFixture();
        const entries = document.history.length;
        editor.selectTool('rotate-view');
        editor.pointerDown(event(10, 10));
        editor.pointerMove(event(50, 10));
        editor.pointerUp();
        expect(editor.navState.value?.rotation).toBe(20);
        editor.pointerDown(event(10, 10));
        editor.pointerMove(event(30, 10));
        editor.pointerUp();
        expect(editor.navState.value?.rotation).toBe(30);
        expect(document.history).toHaveLength(entries);
    });
    it('updates selected text from the options bar with undo and lock protection', async () => {
        const {editor, document} = await editorFixture();
        editor.selectTool('text');
        editor.textDialog({x: 2, y: 3});
        editor.values.text = 'Edit me';
        editor.values.size = 12;
        await editor.confirmDialog();
        editor.setOption('fontSize', 18);
        editor.setOption('font', 'Georgia');
        editor.setColor('foreground', '#ff0000');
        expect(editor.activeLayer.value?.text).toMatchObject({size: 18, family: 'Georgia', color: '#ff0000'});
        editor.execute('undo');
        expect(editor.activeLayer.value?.text?.color).toBe('#000000');
        editor.toggleLock();
        editor.setOption('fontSize', 40);
        expect(editor.activeLayer.value?.text?.size).toBe(18);
        expect(editor.error.value).toContain('Unlock the text layer');
        expect(document.layers).toHaveLength(2);
    });
    it('creates a closed freehand selection from multiple pointer segments', async () => {
        const {editor, document, event} = await editorFixture();
        editor.snap.value = false;
        editor.selectTool('lasso');
        editor.pointerDown(event(3, 3));
        editor.pointerMove(event(26, 3));
        editor.pointerMove(event(26, 20));
        editor.pointerMove(event(3, 20));
        editor.pointerUp();
        const selection = ctx(document.selection!);
        expect(selection.getImageData(12, 12, 1, 1).data[3]).toBe(255);
        expect(selection.getImageData(1, 1, 1, 1).data[3]).toBe(0);
        editor.execute('undo');
        expect(document.selection).toBeNull();
    });
    it('snaps moved layer bounds to canvas edges and guides, while Snap off preserves the drag delta', async () => {
        const {editor, document, event} = await editorFixture();
        const layer = document.layers[0];
        ctx(layer.surface).fillStyle = '#ff0000';
        ctx(layer.surface).fillRect(8, 5, 6, 6);
        editor.options.autoSelect = false;
        editor.selectTool('move');
        editor.pointerDown(event(11, 8));
        editor.pointerMove(event(6, 8));
        editor.pointerUp();
        expect(layer.matrix[4]).toBe(-8);
        layer.matrix = [1, 0, 0, 1, 0, 0];
        editor.snap.value = false;
        editor.pointerDown(event(11, 8));
        editor.pointerMove(event(6, 8));
        editor.pointerUp();
        expect(layer.matrix[4]).toBe(-5);
        layer.matrix = [1, 0, 0, 1, 0, 0];
        document.guides = [{axis: 'x', position: 26}];
        editor.snap.value = true;
        editor.pointerDown(event(11, 8));
        editor.pointerMove(event(25, 8));
        editor.pointerUp();
        expect(layer.matrix[4]).toBe(15);
    });
    it('records ruler-created guides distinctly in history and restores them on undo/redo', async () => {
        const {editor, document, event} = await editorFixture();
        const down = {...event(5, 0), stopPropagation() {}} as PointerEvent;
        editor.rulerDown(down, 'x');
        editor.pointerMove(event(9, 10));
        editor.pointerUp();
        expect(document.history.at(-1)?.label).toBe('New Guide');
        expect(document.guides).toEqual([{axis: 'x', position: 9}]);
        editor.execute('undo');
        expect(document.guides).toEqual([]);
        editor.execute('redo');
        expect(document.guides).toEqual([{axis: 'x', position: 9}]);
    });
    it('preserves each document view and reselect state when switching tabs', async () => {
        const { editor, document: first } = await editorFixture();
        editor.setZoom(200);
        editor.execute('select-all');
        editor.execute('deselect');
        editor.newDocumentDialog();
        editor.values.width = 16;
        editor.values.height = 16;
        await editor.confirmDialog();
        await settle();
        const second = editor.documents.value[1];
        editor.setZoom(50);
        editor.execute('reselect');
        expect(second.selection).toBeNull();
        editor.switchDocument(first.id);
        await settle();
        expect(editor.navState.value?.zoomPercent).toBe(200);
        editor.execute('reselect');
        expect(first.selection?.width).toBe(32);
        expect(first.selection?.height).toBe(24);
        editor.closeDocument(first.id);
        await editor.confirmDialog();
        await settle();
        expect(editor.activeId.value).toBe(second.id);
        expect(editor.navState.value?.zoomPercent).toBe(50);
    });
    it('starts Quick Mask fully selected and paints the mask without changing artwork', async () => {
        const { editor, document, event } = await editorFixture();
        document.layers[0].surface = canvas(32, 24, '#ffffff');
        editor.execute('quick-mask');
        expect([...ctx(editor.artCanvas.value!).getImageData(12, 12, 1, 1).data]).toEqual([255, 255, 255, 255]);
        editor.options.size = 5;
        editor.options.hardness = 1;
        editor.selectTool('brush');
        editor.pointerDown(event(12, 12));
        editor.pointerUp();
        editor.execute('quick-mask');
        expect(ctx(document.selection!).getImageData(12, 12, 1, 1).data[3]).toBe(0);
        expect(ctx(document.selection!).getImageData(2, 2, 1, 1).data[3]).toBe(255);
        expect([...ctx(composite(document)).getImageData(12, 12, 1, 1).data]).toEqual([255, 255, 255, 255]);
    });
    it('paints grayscale masks and clips mask fills to the current selection', async () => {
        const { editor, document, event } = await editorFixture();
        const layer = document.layers[0];
        layer.surface = canvas(32, 24, '#ff0000');
        editor.execute('mask-reveal');
        editor.setColor('foreground', '#808080');
        editor.options.size = 5;
        editor.options.hardness = 1;
        editor.selectTool('brush');
        editor.pointerDown(event(12, 12));
        editor.pointerUp();
        expect(ctx(layer.mask!).getImageData(12, 12, 1, 1).data[3]).toBe(128);
        document.selection = selectShape(32, 24, 'rectangle', [{ x: 0, y: 0 }, { x: 16, y: 24 }]);
        editor.execute('fill');
        editor.values.color = '#000000';
        await editor.confirmDialog();
        expect(ctx(layer.mask!).getImageData(4, 4, 1, 1).data[3]).toBe(0);
        expect(ctx(layer.mask!).getImageData(24, 4, 1, 1).data[3]).toBe(255);
        expect([...ctx(layer.surface).getImageData(4, 4, 1, 1).data]).toEqual([255, 0, 0, 255]);
    });
    it('applies bucket, gradient and adjustment commands to masks without rasterizing their group', async () => {
        const { editor, document, event } = await editorFixture();
        const group = createLayer(1, 1, 'Artwork');
        group.kind = 'group';
        const child = createLayer(32, 24, 'Red', '#ff0000');
        group.children.push(child);
        addLayer(document, group);
        editor.execute('mask-reveal');
        editor.selectTool('bucket');
        editor.pointerDown(event(12, 12));
        expect(editor.error.value).toBe('');
        expect(ctx(group.mask!).getImageData(12, 12, 1, 1).data[3]).toBe(0);
        editor.selectTool('gradient');
        editor.pointerDown(event(0, 12));
        editor.pointerMove(event(32, 12));
        editor.pointerUp();
        const left = ctx(group.mask!).getImageData(2, 12, 1, 1).data[3];
        const right = ctx(group.mask!).getImageData(29, 12, 1, 1).data[3];
        expect(left).toBeLessThan(30);
        expect(right).toBeGreaterThan(225);
        editor.execute('invert');
        expect(ctx(group.mask!).getImageData(2, 12, 1, 1).data[3]).toBe(255 - left);
        expect(group.kind).toBe('group');
        expect(group.children).toHaveLength(1);
        expect([...ctx(child.surface).getImageData(12, 12, 1, 1).data]).toEqual([255, 0, 0, 255]);
    });
    it('moves only selected pixels, preserving the remainder and moving the selection', async () => {
        const { editor, document, event } = await editorFixture();
        const layer = document.layers[0]; layer.surface = canvas(32, 24, '#ff0000'); document.selection = selectShape(32, 24, 'rectangle', [{ x: 1, y: 1 }, { x: 5, y: 5 }]); checkpoint(document, 'Arrange'); editor.historyTo(document.historyIndex);
        editor.options.autoSelect = false; editor.snap.value = false; editor.selectTool('move');
        editor.pointerDown(event(3, 3)); editor.pointerMove(event(13, 3)); editor.pointerUp();
        expect([...ctx(composite(document)).getImageData(2, 2, 1, 1).data]).toEqual([0, 0, 0, 0]);
        expect([...ctx(composite(document)).getImageData(12, 2, 1, 1).data]).toEqual([255, 0, 0, 255]);
        expect([...ctx(composite(document)).getImageData(25, 15, 1, 1).data]).toEqual([255, 0, 0, 255]);
    });
    it('previews crop without changing dimensions, then commits and undoes it', async () => {
        const { editor, document, event } = await editorFixture();
        editor.selectTool('crop'); editor.pointerDown(event(2, 2)); editor.pointerMove(event(18, 14)); editor.pointerUp();
        expect(document.width).toBe(32); expect(editor.cropPreview.value).toEqual({ x: 2, y: 2, width: 16, height: 12 });
        editor.applyCrop(); await settle(); expect(document.width).toBe(16); expect(document.height).toBe(12);
        editor.execute('undo'); await settle(); expect(document.width).toBe(32); expect(editor.navState.value?.canvasWidth).toBe(32);
    });
    it('clips crop bounds to the document and leaves the document untouched on cancellation', async () => {
        const { editor, document, event } = await editorFixture();
        editor.selectTool('crop');
        editor.pointerDown(event(-4, -2));
        editor.pointerMove(event(10, 10));
        editor.pointerUp();
        expect(editor.cropPreview.value).toEqual({ x: 0, y: 0, width: 10, height: 10 });
        editor.cancelCrop();
        expect(document.width).toBe(32);
        expect(document.history.length).toBe(1);
    });
    it('cancels transforms without mutating history and transforms a linked mask when committed', async () => {
        const { editor, document } = await editorFixture(); let layer = document.layers[0]; layer.surface = canvas(32, 24, '#ff0000'); layer.mask = canvas(32, 24, '#ffffff'); checkpoint(document, 'Arrange'); editor.historyTo(document.historyIndex); layer = document.layers[0];
        const originalMask = layer.mask; const entries = document.history.length;
        editor.execute('transform'); editor.setTransform('x', 5); editor.cancelTransform(); expect(layer.matrix).toEqual([1, 0, 0, 1, 0, 0]); expect(layer.mask).toBe(originalMask); expect(document.history.length).toBe(entries);
        editor.execute('transform'); editor.setTransform('x', 5); editor.applyTransform(); expect(document.history.length).toBe(entries + 1); expect(ctx(layer.mask!).getImageData(1, 1, 1, 1).data[3]).toBe(0);
    });
    it('rotates a non-square document with transformed groups, masks and guides', async () => {
        const {editor, document} = await editorFixture();
        const group = createLayer(1, 1, 'Transformed');
        group.kind = 'group';
        group.matrix = [1, 0, 0, 1, 2, 0];
        group.mask = canvas(32, 24, '#ffffff');
        const layer = createLayer(32, 24, 'Shape');
        ctx(layer.surface).fillStyle = '#ff0000';
        ctx(layer.surface).fillRect(25, 2, 3, 5);
        group.children.push(layer);
        addLayer(document, group);
        document.guides = [{axis: 'x', position: 28}];
        checkpoint(document, 'Arrange');
        editor.historyTo(document.historyIndex);
        const before = composite(document);
        const expected = canvas(24, 32);
        const context = ctx(expected);
        context.setTransform(0, 1, -1, 0, 24, 0);
        context.drawImage(before, 0, 0);
        editor.execute('image-rotate90');
        await settle();
        expect(editor.error.value).toBe('');
        expect(document.width).toBe(24);
        expect(document.height).toBe(32);
        expect(document.guides).toEqual([{axis: 'y', position: 28}]);
        expect([...ctx(composite(document)).getImageData(0, 0, 24, 32).data]).toEqual([...ctx(expected).getImageData(0, 0, 24, 32).data]);
        editor.execute('undo');
        await settle();
        expect(document.width).toBe(32);
        expect(document.guides).toEqual([{axis: 'x', position: 28}]);
    });
    it('edits raster masks on groups and paints no source pixels', async () => {
        const { editor, document, event } = await editorFixture(); const group = createLayer(1, 1, 'Group'); group.kind = 'group'; group.children.push(createLayer(32, 24, 'Artwork', '#ff0000')); addLayer(document, group); checkpoint(document, 'Arrange'); editor.historyTo(document.historyIndex);
        editor.execute('mask-reveal'); editor.selectTool('brush'); editor.options.hardness = 1; editor.pointerDown(event(12, 12)); editor.pointerUp();
        expect(editor.error.value).toBe(''); expect(ctx(composite(document)).getImageData(12, 12, 1, 1).data[3]).toBe(0); expect(ctx(group.children[0].surface).getImageData(12, 12, 1, 1).data[3]).toBe(255);
    });
    it('has a real handler for every advertised menu command', async () => {
        const { editor } = await editorFixture();
        const ids = menus.flatMap(menu => menu.items.flatMap(item => item.children || [item])).filter(item => !item.divider).map(item => item.id);
        const blockedActions = new Set(['open', 'place', 'save', 'save-project', 'save-psd', 'export-png', 'export-jpeg', 'export-webp', 'fullscreen']);

        for (const id of ids) {
            if (blockedActions.has(id)) {
                continue;
            }

            editor.closeDialog();

            if (editor.transform.active) {
                editor.cancelTransform();
            }

            editor.execute(id);
            expect(editor.error.value, id).not.toContain('Unknown command');
        }
    });
    it('performs editing and encoding without calling network APIs', async () => {
        const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network must not be used'));
        const xhr = vi.spyOn(XMLHttpRequest.prototype, 'open');
        const { editor, event, document } = await editorFixture(); editor.selectTool('brush'); editor.pointerDown(event(12, 12)); editor.pointerUp(); editor.execute('invert'); editor.execute('undo');
        expect(exportProject(document)).toContain('photopea-local'); expect(pngBuffer(composite(document)).byteLength).toBeGreaterThan(20); expect(editor.error.value).toBe(''); expect(fetch).not.toHaveBeenCalled(); expect(xhr).not.toHaveBeenCalled();
    });
});
