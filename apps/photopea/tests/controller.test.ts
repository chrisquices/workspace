import { createApp, h, nextTick } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEditor } from '../src/editor';
import { canvas, composite, createLayer, ctx, addLayer, checkpoint } from '../src/model';
import { selectShape } from '../src/pixels';
import { menus } from '../src/catalog';
import { exportProject, pngBuffer } from '../src/formats';
let cleanup: (() => void) | undefined;
afterEach(() => {
    cleanup?.(); document.body.innerHTML = ''; vi.restoreAllMocks();
});
async function settle() {
    await nextTick(); await new Promise(resolve => setTimeout(resolve, 0)); await nextTick();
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
