import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue';
import { createImage } from 'workspace-packages/ui-interactions/image';
import type { ImageEngine, ImageState } from 'workspace-packages/ui-interactions/image';
import { createDropzone } from 'workspace-packages/ui-interactions/dropzone';
import type { DropzoneEngine } from 'workspace-packages/ui-interactions/dropzone';
import { addLayer, ancestors, blendModes, canvas, checkpoint, composite, compositeLayers, copyCanvas, createDocument, createLayer, ctx, documentLayerPixels, duplicateLayer, editable, flatten, getContainer, getLayer, hitLayer, identity, inverseMatrix, layerMaskPixels, layerPixels, localDelta, moveLayer, multiply, parentMatrix, rasterize, removeLayer, replacePixels, resize, restoreHistory, snapshot, transact, transformLayer, transformMask as transformLayerMask, transformedSurface } from './model';
import type { EditorDocument, Layer, Matrix, Point, VectorData, DocumentState } from './model';
import { blur, brushFilter, combineSelection, erase, filterPixels, invertSelection, liquify, maskPixels, paint, pixelsMask, retouch, selectShape, selectionBounds, selectionOutline, wand } from './pixels';
import { download, exportImage, exportProject, exportPsd, fileAccept, importFile, psdNotice } from './formats';
import { brushTools, filterSpecs, limitations, menus, selectionTools, shapeTools, toolGroups } from './catalog';
import type { FieldSpec, Tool } from './catalog';
export function useEditor() {
    const documents = shallowRef<EditorDocument[]>([]);
    const activeId = ref('');
    const revision = ref(0);
    const current = computed(() => {
        void revision.value;
        const doc = documents.value.find(item => item.id === activeId.value);

        return doc ? { ...doc } : null;
    });
    const doc = (): EditorDocument => {
        const value = documents.value.find(item => item.id === activeId.value);

        if (!value) {
            throw new Error('Create or open a document first.');
        }

        return value;
    };
    const activeLayer = computed(() => current.value ? getLayer(current.value) : undefined);
    const rows = computed(() => current.value ? flatten(current.value.layers) : []);
    const tool = ref('move');
    const selectedTools = reactive(toolGroups.map(group => group[0].id));
    const activeTool = computed(() => toolGroups.flat().find(item => item.id === tool.value) || { id: tool.value, name: 'Liquify', key: '', icon: 'Waves' });
    const groupPopup = ref(-1);
    const colors = reactive({ foreground: '#000000', background: '#ffffff' });
    const options = reactive({
        size: 25, hardness: 0.75, opacity: 100, tolerance: 32, contiguous: true, selectionMode: 'replace',
        strokeWidth: 2, fillShape: true, sides: 5, font: 'Arial', fontSize: 48, bold: false, italic: false, align: 'left', leading: 1.2,
        autoSelect: true, controls: true, pressure: true, liquifyMode: 'push', zoomOut: false
    });
    const panels = reactive({ history: true, color: true, navigator: false, layers: true });
    const activeTab = ref('layers');
    const channel = ref('RGB');
    const maskEditing = ref(false);
    const showRulers = ref(true), showGrid = ref(false), showGuides = ref(true), snap = ref(true), quickMask = ref(false);
    const sidebarCollapsed = ref(false), toolsWide = ref(false), hidePanels = ref(false);
    const error = ref(''), status = ref('Open a local file or create a new document.'), busy = ref(false);
    const viewport = ref<HTMLElement | null>(null), artCanvas = ref<HTMLCanvasElement | null>(null), overlayCanvas = ref<HTMLCanvasElement | null>(null);
    const rulerX = ref<HTMLCanvasElement | null>(null), rulerY = ref<HTMLCanvasElement | null>(null), navigatorCanvas = ref<HTMLCanvasElement | null>(null);
    const navState = shallowRef<ImageState | null>(null);
    const stageStyle = computed(() => ({ width: `${current.value?.width ?? 0}px`, height: `${current.value?.height ?? 0}px`, transform: `translate(-50%, -50%) ${navState.value?.transform ?? ''}` }));
    let navigation: ImageEngine | null = null, dropzone: DropzoneEngine | null = null;
    let navigationGeneration = 0;
    let clipboard: HTMLCanvasElement | null = null, previousSelection: HTMLCanvasElement | null = null;
    const savedSelections = new Map<string, HTMLCanvasElement | null>();
    const savedViews = new Map<string, { scale: number; x: number; y: number; rotation: number }>();
    let cloneSource: Point | null = null, spaceHeld = false, controlHeld = false, lastToggle = -1;
    let lastFilter: {
        id: string;
        values: Record<string, number>;
    } | null = null;
    let drag: {
        kind: string;
        points: Point[];
        start: Point;
        client: Point;
        before: DocumentState;
        surface?: HTMLCanvasElement;
        remainder?: HTMLCanvasElement;
        matrix?: Matrix;
        mode?: string;
        vertex?: number;
        guide?: number;
        handle?: number;
        rotation?: number;
        bounds?: { x: number; y: number; width: number; height: number };
        transform?: { x: number; y: number; width: number; height: number; angle: number; skew: number };
    } | null = null;
    let pendingPath: Point[] = [], frameRequest = 0, lastStrokeRender = 0;
    const thumbnails = reactive<Record<string, string>>({});
    const fonts = ref(['Arial', 'Verdana', 'Georgia', 'Times New Roman', 'Courier New', 'Segoe UI']);
    const dialog = shallowRef<{
        id: string;
        title: string;
        fields: FieldSpec[];
        message?: string;
        lines?: string[];
        confirm?: string;
        onConfirm?: () => Promise<void> | void;
    } | null>(null);
    const values = reactive<Record<string, any>>({});
    const dialogPreview = ref('');
    const dialogFields = computed(() => (dialog.value?.fields || []).filter(field => field.key !== 'quality' || values.format !== 'png'));
    const cursor = reactive({ x: 0, y: 0, visible: false });
    const cropPreview = shallowRef<{ x: number; y: number; width: number; height: number } | null>(null);
    const transform = reactive({ active: false, x: 0, y: 0, width: 100, height: 100, angle: 0, skew: 0 });
    let transformMask: HTMLCanvasElement | null = null;
    let transformMaskMatrix: Matrix | undefined;
    let transformBase: Matrix = identity(), transformBounds = { x: 0, y: 0, width: 1, height: 1 };
    const stamp = () => {
        revision.value++;
        draw();
    };
    const showError = (cause: unknown) => {
        error.value = cause instanceof Error ? cause.message : String(cause);
    };
    const attempt = (operation: () => void) => {
        try {
            operation();
            error.value = '';
        } catch (cause) {
            showError(cause);
        }
    };
    const edit = (label: string, operation: () => void) => {
        if (transform.active) {
            throw new Error('Confirm or cancel the transform before editing.');
        }

        transact(doc(), label, operation);
        lastToggle = -1;
        stamp();
        updateThumbnails();
    };
    const currentLayer = () => {
        if (!maskEditing.value && !quickMask.value) {
            return editable(doc(), tool.value === 'move' || transform.active);
        }

        const layer = getLayer(doc());

        if (!layer || layer.locked) {
            throw new Error('Select an unlocked layer.');
        }

        return layer;
    };
    const requireLayer = () => {
        const layer = getLayer(doc());

        if (!layer) {
            throw new Error('Select a layer first.');
        }

        return layer;
    };
    function selectTool(id: string) {
        if (transform.active) {
            return;
        }

        cropPreview.value = null;
        tool.value = id;
        groupPopup.value = -1;
        pendingPath = [];
        const index = toolGroups.findIndex(group => group.some(item => item.id === id));

        if (index >= 0) {
            selectedTools[index] = id;
        }

        status.value = id === 'clone' || id === 'heal' ? 'Alt-click to set the source, then paint.' : id === 'pen' || id === 'polygon-select' ? 'Click to add points. Enter or double-click finishes; Escape cancels.' : id === 'path-select' ? 'Drag a path point to edit its position.' : '';
        drawOverlay();
    }
    function groupTool(index: number): Tool {
        return toolGroups[index].find(item => item.id === selectedTools[index]) || toolGroups[index][0];
    }
    function selectGroupTool(index: number) {
        selectTool(groupTool(index).id);
    }
    function openToolGroup(index: number) {
        groupPopup.value = groupPopup.value === index ? -1 : index;
    }
    function swapColors() {
        [colors.foreground, colors.background] = [colors.background, colors.foreground];
    }
    function resetColors() {
        colors.foreground = '#000000';
        colors.background = '#ffffff';
    }
    function selectLayer(id: string, mask = false) {
        if (transform.active) {
            return;
        }

        doc().activeId = id;
        maskEditing.value = mask;
        stamp();
    }
    function toggleVisible(id: string) {
        attempt(() => edit('Layer Visibility', () => {
            const layer = getLayer(doc(), id)!;
            layer.visible = !layer.visible;
        }));
    }
    function toggleLock() {
        attempt(() => edit('Lock Layer', () => {
            const layer = requireLayer();
            layer.locked = !layer.locked;
        }));
    }
    function toggleGroup(id: string) {
        const layer = getLayer(doc(), id);

        if (layer) {
            layer.expanded = !layer.expanded;
            stamp();
        }
    }
    function setOpacity(value: unknown) {
        attempt(() => edit('Layer Opacity', () => {
            requireLayer().opacity = Math.max(0, Math.min(1, Number(value) / 100));
        }));
    }
    function setBlend(value: unknown) {
        attempt(() => edit('Blending Mode', () => {
            requireLayer().blend = String(value) as Layer['blend'];
        }));
    }
    function reorderLayer(source: string, target: string, inside = false) {
        attempt(() => edit('Move Layer', () => moveLayer(doc(), source, target, inside)));
    }
    function dragLayer(event: DragEvent, id: string) {
        event.dataTransfer?.setData('application/x-photopea-layer', id);
    }
    function dropLayer(event: DragEvent, id: string) {
        event.preventDefault();
        const source = event.dataTransfer?.getData('application/x-photopea-layer');

        if (source) {
            reorderLayer(source, id, event.shiftKey);
        }
    }
    function updateThumbnails() {
        if (!current.value) {
            return;
        }

        for (const { layer } of rows.value) {
            const result = canvas(48, 32);
            const c = ctx(result);
            c.drawImage(layerPixels(layer, doc().width, doc().height), 0, 0, 48, 32);
            thumbnails[layer.id] = result.toDataURL();
        }
    }
    function renderSource() {
        const documentState = doc();
        let output = composite(documentState);

        if (channel.value !== 'RGB') {
            const c = ctx(output), data = c.getImageData(0, 0, output.width, output.height);
            const index = { Red: 0, Green: 1, Blue: 2, Alpha: 3 }[channel.value] ?? 0;

            for (let i = 0; i < data.data.length; i += 4) {
                const n = data.data[i + index];
                data.data[i] = data.data[i + 1] = data.data[i + 2] = n;
                data.data[i + 3] = 255;
            }

            c.putImageData(data, 0, 0);
        }
        if (quickMask.value) {
            const overlay = documentState.selection ? invertSelection(documentState.selection, documentState.width, documentState.height) : canvas(documentState.width, documentState.height);
            const c = ctx(overlay);
            c.globalCompositeOperation = 'source-in';
            c.fillStyle = '#ff0000';
            c.fillRect(0, 0, overlay.width, overlay.height);
            const target = copyCanvas(output);
            const targetContext = ctx(target);
            targetContext.globalAlpha = 0.4;
            targetContext.drawImage(overlay, 0, 0);
            output = target;
        }

        return output;
    }
    function draw() {
        if (!current.value || !artCanvas.value) {
            return;
        }

        const d = doc(), target = artCanvas.value;
        target.width = d.width;
        target.height = d.height;
        ctx(target).drawImage(renderSource(), 0, 0);
        drawOverlay();
        drawRulers();

        if (navigatorCanvas.value) {
            const target = navigatorCanvas.value;
            target.width = 230;
            target.height = 110;
            const c = ctx(target);
            const scale = Math.min(230 / d.width, 110 / d.height);
            c.drawImage(composite(d), (230 - d.width * scale) / 2, (110 - d.height * scale) / 2, d.width * scale, d.height * scale);
        }
    }
    function drawOverlay() {
        if (!current.value || !overlayCanvas.value) {
            return;
        }

        const d = doc(), target = overlayCanvas.value;
        target.width = d.width;
        target.height = d.height;
        const c = ctx(target), scale = navState.value?.scale || 1;
        c.lineWidth = 1 / scale;

        if (showGrid.value) {
            c.strokeStyle = 'rgba(100,100,100,.45)';
            c.beginPath();

            for (let x = 0; x < d.width; x += 50) {
                c.moveTo(x, 0);
                c.lineTo(x, d.height);
            }

            for (let y = 0; y < d.height; y += 50) {
                c.moveTo(0, y);
                c.lineTo(d.width, y);
            }

            c.stroke();
        }
        if (showGuides.value) {
            c.strokeStyle = '#00e4ed';
            c.beginPath();

            for (const guide of d.guides) {
                if (guide.axis === 'x') {
                    c.moveTo(guide.position, 0);
                    c.lineTo(guide.position, d.height);
                } else {
                    c.moveTo(0, guide.position);
                    c.lineTo(d.width, guide.position);
                }
            }

            c.stroke();
        }
        if (d.selection && !quickMask.value) {
            c.drawImage(selectionOutline(d.selection), 0, 0);
        }
        if (pendingPath.length) {
            c.strokeStyle = '#70b9ff';
            c.beginPath();
            c.moveTo(pendingPath[0].x, pendingPath[0].y);
            pendingPath.slice(1).forEach(point => c.lineTo(point.x, point.y));
            c.stroke();
            pendingPath.forEach(point => {
                c.fillStyle = '#ffffff';
                c.fillRect(point.x - 2 / scale, point.y - 2 / scale, 4 / scale, 4 / scale);
            });
        }
        if (cropPreview.value) {
            const b = cropPreview.value;
            c.fillStyle = 'rgba(0,0,0,.55)';
            c.beginPath(); c.rect(0, 0, d.width, d.height); c.rect(b.x, b.y, b.width, b.height); c.fill('evenodd');
            c.strokeStyle = '#ffffff'; c.strokeRect(b.x, b.y, b.width, b.height);

            for (const fraction of [1 / 3, 2 / 3]) {
                c.beginPath(); c.moveTo(b.x + b.width * fraction, b.y); c.lineTo(b.x + b.width * fraction, b.y + b.height); c.moveTo(b.x, b.y + b.height * fraction); c.lineTo(b.x + b.width, b.y + b.height * fraction); c.stroke();
            }
        }

        const layer = getLayer(d);

        if (tool.value === 'path-select' && layer?.vector) {
            const matrix = new DOMMatrix(multiply(parentMatrix(d, layer.id), layer.matrix));
            const points = layer.vector.points.map(point => new DOMPoint(point.x, point.y).matrixTransform(matrix));
            c.save();
            c.strokeStyle = '#00baff';
            c.beginPath();
            points.forEach((point, index) => {
                if (!index) {
                    c.moveTo(point.x, point.y);
                } else {
                    c.lineTo(point.x, point.y);
                }
            });
            c.stroke();
            points.forEach(point => {
                c.fillStyle = '#ffffff';
                c.fillRect(point.x - 3 / scale, point.y - 3 / scale, 6 / scale, 6 / scale);
            });
            c.restore();
        }
        if (transform.active && layer) {
            const points = transformHandles();
            c.strokeStyle = '#dddddd';
            c.beginPath();
            c.moveTo(points[0].x, points[0].y);
            [2, 4, 6].forEach(index => c.lineTo(points[index].x, points[index].y));
            c.closePath();
            c.stroke();
            points.forEach(point => {
                c.fillStyle = '#ffffff';
                c.fillRect(point.x - 3 / scale, point.y - 3 / scale, 6 / scale, 6 / scale);
                c.strokeStyle = '#333333';
                c.strokeRect(point.x - 3 / scale, point.y - 3 / scale, 6 / scale, 6 / scale);
            });
        }
    }
    function drawRulers() {
        if (!current.value || !navigation || !viewport.value) {
            return;
        }

        const bounds = viewport.value.getBoundingClientRect();

        for (const [axis, target] of [['x', rulerX.value], ['y', rulerY.value]] as const) {
            if (!target) {
                continue;
            }

            target.width = axis === 'x' ? Math.round(bounds.width) : 18;
            target.height = axis === 'y' ? Math.round(bounds.height) : 18;
            const c = ctx(target);
            c.fillStyle = '#333333';
            c.fillRect(0, 0, target.width, target.height);
            c.fillStyle = '#c6c6c6';
            c.strokeStyle = '#8d8d8d';
            c.font = '9px Arial';
            const spacing = 10 ** Math.ceil(Math.log10(45 / (navState.value?.scale || 1)));
            const limit = axis === 'x' ? doc().width : doc().height;

            for (let n = 0; n <= limit; n += spacing / 5) {
                const p = navigation.canvasToViewport(axis === 'x' ? n : 0, axis === 'y' ? n : 0);
                const v = axis === 'x' ? p.x : p.y;
                const major = Math.abs(n / spacing - Math.round(n / spacing)) < 0.001;
                c.beginPath();

                if (axis === 'x') {
                    c.moveTo(v, 18);
                    c.lineTo(v, major ? 10 : 14);

                    if (major) {
                        c.fillText(String(Math.round(n)), v + 2, 9);
                    }
                } else {
                    c.moveTo(18, v);
                    c.lineTo(major ? 10 : 14, v);

                    if (major) {
                        c.save();
                        c.translate(9, v + 2);
                        c.rotate(-Math.PI / 2);
                        c.fillText(String(Math.round(n)), 0, 0);
                        c.restore();
                    }
                }

                c.stroke();
            }
        }
    }
    async function attachNavigation() {
        const generation = ++navigationGeneration;
        navigation?.destroy();
        navigation = null;
        navState.value = null;
        await nextTick();

        if (generation !== navigationGeneration || !current.value || !viewport.value) {
            return;
        }

        const d = doc();
        navigation = createImage(document.createElement('img'), {
            viewport: viewport.value, canvasWidth: d.width, canvasHeight: d.height,
            minZoom: 0.01, maxZoom: 32, panBounds: 'free', wheelZoom: false, dragPan: false, keyboardShortcuts: false, doubleClickZoom: false,
            onChange: state => {
                navState.value = state;
                drawRulers();
                drawOverlay();
            }
        });
        navigation.setFitMode('contain');
        navigation.setZoom(Math.min(1, navigation.getState().fitScale * 0.85));
        const savedView = savedViews.get(d.id);

        if (savedView) {
            navigation.setRotation(savedView.rotation);
            navigation.setZoom(savedView.scale);
            navigation.setPan(savedView.x, savedView.y);
        }

        navState.value = navigation.getState();
        draw();
        updateThumbnails();
    }
    function switchDocument(id: string) {
        if (drag) {
            cancelGesture();
        }
        if (activeId.value) {
            savedSelections.set(activeId.value, previousSelection);
        }

        if (navigation && activeId.value) {
            const state = navigation.getState();
            savedViews.set(activeId.value, { scale: state.scale, x: state.offsetX, y: state.offsetY, rotation: state.rotation });
        }

        previousSelection = savedSelections.get(id) || null;

        if (transform.active) {
            cancelTransform();
        }

        cropPreview.value = null;
        activeId.value = id;
        maskEditing.value = false;
        channel.value = 'RGB';
        pendingPath = [];
        cloneSource = null;
        lastToggle = -1;
        void attachNavigation();
    }
    function addDocument(d: EditorDocument) {
        documents.value = [...documents.value, d];
        switchDocument(d.id);

        if (d.warnings.length) {
            status.value = d.warnings.join(' ');
        }
    }
    function openDialog(id: string, title: string, fields: FieldSpec[], defaults: Record<string, any>, onConfirm?: () => void | Promise<void>, message?: string) {
        Object.keys(values).forEach(key => delete values[key]);
        Object.assign(values, defaults);
        error.value = '';
        dialogPreview.value = '';
        dialog.value = { id, title, fields, onConfirm, message };
    }
    function closeDialog(open = false) {
        if (!open && !busy.value) {
            dialog.value = null;
            dialogPreview.value = '';
            error.value = '';
        }
    }
    async function confirmDialog() {
        if (!dialog.value || busy.value) {
            return;
        }

        try {
            for (const field of dialog.value.fields) {
                if ((field.type ?? 'number') === 'number') {
                    const value = Number(values[field.key]);

                    if (!Number.isFinite(value) || (field.min !== undefined && value < field.min) || (field.max !== undefined && value > field.max)) {
                        throw new Error(`Enter a valid value for ${field.label}.`);
                    }

                    values[field.key] = value;
                }
            }

            const confirm = dialog.value.onConfirm;
            busy.value = true;
            await confirm?.();
            dialog.value = null;
            dialogPreview.value = '';
            error.value = '';
        } catch (cause) {
            showError(cause);
        } finally {
            busy.value = false;
        }
    }
    function newDocumentDialog() {
        openDialog('new', 'New Project', [{ key: 'name', label: 'Name', type: 'text' }, { key: 'width', label: 'Width', min: 1, max: 16384 }, { key: 'height', label: 'Height', min: 1, max: 16384 },
        { key: 'background', label: 'Background', type: 'select', options: [{ label: 'White', value: '#ffffff' }, { label: 'Black', value: '#000000' }, { label: 'Transparent', value: 'transparent' }] }], { name: 'New Project', width: 1280, height: 720, background: '#ffffff' }, () => addDocument(createDocument(values.name, Number(values.width), Number(values.height), values.background)));
    }
    function usePreset(width: number, height: number) {
        values.width = width;
        values.height = height;
    }
    function chooseFile(place = false) {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = fileAccept;
        input.multiple = true;
        input.addEventListener('change', () => {
            if (input.files) {
                void openFiles([...input.files], place);
            }
        }, { once: true });
        input.click();
    }
    async function openFiles(files: File[], place = false) {
        if (transform.active) {
            error.value = 'Confirm or cancel the transform before opening a file.';

            return;
        }

        busy.value = true;

        try {
            for (const file of files) {
                if (/\.(ttf|otf|woff2?)$/i.test(file.name)) {
                    const name = file.name.replace(/\.[^.]+$/, '');
                    const font = new FontFace(name, await file.arrayBuffer());
                    await font.load();
                    document.fonts.add(font);
                    fonts.value.push(name);
                    options.font = name;
                    status.value = `Loaded font: ${name}`;
                    continue;
                }

                const loaded = await importFile(file);

                if (place && current.value) {
                    edit('Place Image', () => {
                        const d = doc(), layer = createLayer(loaded.width, loaded.height, loaded.name);
                        const scale = Math.min(1, d.width / loaded.width, d.height / loaded.height);
                        layer.surface = composite(loaded);
                        layer.matrix = [scale, 0, 0, scale, (d.width - loaded.width * scale) / 2, (d.height - loaded.height * scale) / 2];
                        addDocumentLayer(d, layer);
                    });
                } else {
                    addDocument(loaded);
                }
            }

            error.value = '';
        } catch (cause) {
            showError(cause);
        } finally {
            busy.value = false;
        }
    }
    function closeDocument(id: string) {
        const target = documents.value.find(item => item.id === id);

        if (!target) {
            return;
        }

        const close = () => {
            if (id === activeId.value) {
                if (drag) {
                    cancelGesture();
                }
                if (transform.active) {
                    cancelTransform();
                }
            }

            documents.value = documents.value.filter(item => item.id !== id);

            if (id === activeId.value) {
                switchDocument(documents.value.at(-1)?.id || '');
            }

            savedSelections.delete(id);
            savedViews.delete(id);
        };

        if (target.version !== target.savedVersion) {
            openDialog('close', 'Unsaved Changes', [], {}, close, `Close “${target.name}” without saving?`);
            dialog.value!.confirm = 'Discard Changes';
        } else {
            close();
        }
    }
    function saveProject() {
        const d = doc();
        download(exportProject(d), `${d.name}.pea`, 'application/json');
        d.savedVersion = d.version;
        stamp();
    }
    function savePsdDialog() {
        openDialog('save-psd', 'Save as PSD', [], {}, () => {
            download(exportPsd(doc()), `${doc().name}.psd`, 'image/vnd.adobe.photoshop');
            status.value = 'PSD exported. Save a PEA file to retain all local editing data.';
        }, psdNotice);
    }
    function exportDialog(format: 'png' | 'jpeg' | 'webp') {
        const d = doc();
        openDialog('export', 'Save for Web', [{ key: 'format', label: 'Format', type: 'select', options: [{ label: 'PNG', value: 'png' }, { label: 'JPG', value: 'jpeg' }, { label: 'WEBP', value: 'webp' }] },
        { key: 'width', label: 'Width', min: 1, max: 16384 }, { key: 'height', label: 'Height', min: 1, max: 16384 }, { key: 'quality', label: 'Quality (%)', min: 1, max: 100 }], { format, width: d.width, height: d.height, quality: 90 }, async () => {
            const output = await exportImage(d, values.format, Number(values.width), Number(values.height), Number(values.quality) / 100);
            download(output, `${d.name}.${values.format === 'jpeg' ? 'jpg' : values.format}`, output.type);
            status.value = `Exported ${(output.size / 1024).toFixed(1)} KB`;
        });
        const thumbnail = canvas(400, Math.max(1, Math.round(d.height / d.width * 400)));
        ctx(thumbnail).drawImage(composite(d), 0, 0, thumbnail.width, thumbnail.height);
        dialogPreview.value = thumbnail.toDataURL();
    }
    function applyFilter(id: string, parameters: Record<string, number> = {}) {
        if (id === 'levels' && parameters.black >= parameters.white) {
            throw new Error('Input white must be greater than input black.');
        }

        edit(filterSpecs[id]?.title || id, () => {
            const layer = currentLayer();
            replaceTargetPixels(doc(), layer, filterPixels(getTargetSurface(layer), id, parameters));
        });
        lastFilter = { id, values: { ...parameters } };
    }
    function filterDialog(id: string) {
        currentLayer();
        const spec = filterSpecs[id];
        openDialog(id, spec.title, spec.fields, spec.values, () => applyFilter(id, { ...values }));
        updateFilterPreview();
    }
    function updateFilterPreview() {
        const id = dialog.value?.id;

        if (!id || !filterSpecs[id] || !current.value) {
            return;
        }

        try {
            const preview = snapshot(doc());
            const layer = getLayer(preview)!;
            const filtered = filterPixels(getTargetSurface(layer, preview), id, values);
            replaceTargetPixels(preview, layer, filtered);
            const source = composite(preview);
            const thumbnail = canvas(360, Math.max(1, Math.round(source.height / source.width * 360)));
            ctx(thumbnail).drawImage(source, 0, 0, thumbnail.width, thumbnail.height);
            dialogPreview.value = thumbnail.toDataURL();
        } catch {
            dialogPreview.value = '';
        }
    }
    function resizeDialog(resample: boolean) {
        const d = doc();
        openDialog(resample ? 'image-size' : 'canvas-size', resample ? 'Image Size' : 'Canvas Size', [{ key: 'width', label: 'Width (px)', min: 1, max: 16384 }, { key: 'height', label: 'Height (px)', min: 1, max: 16384 },
        ...(!resample ? [{ key: 'center', label: 'Anchor at center', type: 'checkbox' }] : [])], { width: d.width, height: d.height, center: true }, () => {
            edit(resample ? 'Image Size' : 'Canvas Size', () => resize(d, Number(values.width), Number(values.height), resample, values.center ? (Number(values.width) - d.width) / 2 : 0, values.center ? (Number(values.height) - d.height) / 2 : 0));
            void attachNavigation();
        });
    }
    function textDialog(point?: Point) {
        const layer = getLayer(doc());
        const existing = layer?.kind === 'text' ? layer : null;
        const t = existing?.text;
        openDialog('text', 'Type', [{ key: 'text', label: 'Text', type: 'textarea' }, { key: 'font', label: 'Font', type: 'select', options: fonts.value.map(font => ({ label: font, value: font })) },
        { key: 'size', label: 'Size (px)', min: 1, max: 1000 }, { key: 'color', label: 'Color', type: 'color' }, { key: 'bold', label: 'Bold', type: 'checkbox' }, { key: 'italic', label: 'Italic', type: 'checkbox' },
        { key: 'align', label: 'Alignment', type: 'select', options: ['left', 'center', 'right'].map(value => ({ label: value, value })) }, { key: 'leading', label: 'Line height', min: 0.5, max: 4, step: 0.1 }], { text: t?.text || '', font: t?.family || options.font, size: t?.size || options.fontSize, color: t?.color || colors.foreground, bold: t?.bold ?? options.bold, italic: t?.italic ?? options.italic, align: t?.align || options.align, leading: t?.leading || options.leading }, () => edit('Type', () => {
            if (!String(values.text).trim()) {
                throw new Error('Enter some text.');
            }

            const target = existing || createLayer(doc().width, doc().height, String(values.text).slice(0, 30));
            target.kind = 'text';
            target.text = { text: String(values.text), x: t?.x ?? point?.x ?? 40, y: t?.y ?? point?.y ?? 40, size: Number(values.size), family: values.font, color: values.color, bold: values.bold, italic: values.italic, align: values.align, leading: Number(values.leading) };

            if (!existing) {
                addDocumentLayer(doc(), target);
            } else if (existing.locked) {
                throw new Error('Unlock the text layer first.');
            }
        }));
    }
    function effectsDialog() {
        const layer = requireLayer();
        const e = layer.effects;
        openDialog('effects', 'Layer Style', [{ key: 'shadow', label: 'Drop Shadow', type: 'checkbox' }, { key: 'shadowColor', label: 'Shadow color', type: 'color' }, { key: 'shadowBlur', label: 'Size', min: 0, max: 200 }, { key: 'shadowX', label: 'Distance X', min: -500, max: 500 }, { key: 'shadowY', label: 'Distance Y', min: -500, max: 500 },
        { key: 'stroke', label: 'Stroke (px)', min: 0, max: 100 }, { key: 'strokeColor', label: 'Stroke color', type: 'color' }, { key: 'overlayEnabled', label: 'Color Overlay', type: 'checkbox' }, { key: 'overlay', label: 'Overlay color', type: 'color' }], { ...e, overlayEnabled: !!e.overlay, overlay: e.overlay || '#ff0000' }, () => edit('Layer Style', () => {
            layer.effects = { shadow: !!values.shadow, shadowColor: values.shadowColor, shadowBlur: Number(values.shadowBlur), shadowX: Number(values.shadowX), shadowY: Number(values.shadowY), stroke: Number(values.stroke), strokeColor: values.strokeColor, overlay: values.overlayEnabled ? values.overlay : '' };
        }));
    }
    function applySelection(next: HTMLCanvasElement | null, label = 'Selection') {
        edit(label, () => {
            previousSelection = doc().selection;
            doc().selection = next;
        });
    }
    function modifySelection(id: string) {
        if (!doc().selection) {
            throw new Error('Make a selection first.');
        }

        openDialog(id, id === 'feather' ? 'Feather Selection' : 'Modify Selection', [{ key: 'radius', label: 'Radius (px)', min: 1, max: 100 }], { radius: 5 }, () => {
            const original = doc().selection!;
            const radius = Number(values.radius);

            if (id === 'feather') {
                applySelection(blur(original, radius), 'Feather');

                return;
            }

            const expanded = canvas(doc().width, doc().height);
            const c = ctx(expanded);
            const source = id === 'contract-selection' ? invertSelection(original, doc().width, doc().height) : original;

            for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / Math.max(16, radius * 3)) {
                c.drawImage(source, Math.cos(angle) * radius, Math.sin(angle) * radius);
            }

            c.drawImage(source, 0, 0);

            if (id === 'border-selection') {
                c.globalCompositeOperation = 'destination-out';
                c.drawImage(original, 0, 0);
            }

            applySelection(id === 'contract-selection' ? invertSelection(expanded, doc().width, doc().height) : expanded, 'Modify Selection');
        });
    }
    function copy(merged = false) {
        const d = doc();
        clipboard = merged ? composite(d) : maskEditing.value || quickMask.value ? getTargetSurface(requireLayer()) : documentLayerPixels(d, requireLayer());

        if (d.selection) {
            const c = ctx(clipboard);
            c.globalCompositeOperation = 'destination-in';
            c.drawImage(d.selection, 0, 0);
        }

        status.value = 'Copied pixels to the editor clipboard.';
    }
    function clearPixels() {
        edit('Clear', () => {
            const layer = currentLayer();
            replaceTargetPixels(doc(), layer, canvas(doc().width, doc().height, maskEditing.value || quickMask.value ? colors.background : undefined));
        });
    }
    function paste() {
        if (!clipboard) {
            throw new Error('Copy pixels first, or paste an image from the system clipboard using Ctrl+V.');
        }

        edit('Paste', () => {
            const layer = createLayer(doc().width, doc().height, 'Pasted Layer');
            ctx(layer.surface).drawImage(clipboard!, 0, 0);
            addDocumentLayer(doc(), layer);
        });
    }
    function fillDialog(stroke = false) {
        currentLayer();
        openDialog(stroke ? 'stroke' : 'fill', stroke ? 'Stroke' : 'Fill', [{ key: 'color', label: 'Color', type: 'color' }, { key: 'opacity', label: 'Opacity (%)', min: 0, max: 100 }, ...(stroke ? [{ key: 'width', label: 'Width (px)', min: 1, max: 200 }] : [])], { color: colors.foreground, opacity: 100, width: 2 }, () => edit(stroke ? 'Stroke' : 'Fill', () => {
            const layer = currentLayer();
            const next = getTargetSurface(layer);
            const c = ctx(next);
            c.fillStyle = values.color;
            c.globalAlpha = Number(values.opacity) / 100;

            if (stroke) {
                if (!doc().selection) {
                    throw new Error('Make a selection first.');
                }

                const boundary = selectionOutline(doc().selection!);
                const outline = canvas(doc().width, doc().height);
                const o = ctx(outline);

                for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 16) {
                    o.drawImage(boundary, Math.cos(angle) * Number(values.width) / 2, Math.sin(angle) * Number(values.width) / 2);
                }

                o.globalCompositeOperation = 'source-in';
                o.fillStyle = values.color;
                o.fillRect(0, 0, outline.width, outline.height);
                c.drawImage(outline, 0, 0);
            } else {
                c.fillRect(0, 0, doc().width, doc().height);
            }

            replaceTargetPixels(doc(), layer, next, stroke ? null : doc().selection);
        }));
    }
    function createGroup(wrap = false) {
        edit('New Group', () => {
            const d = doc(), selected = getLayer(d), container = selected ? getContainer(d, selected.id)! : d.layers;
            const group = createLayer(1, 1, 'Group');
            group.kind = 'group';

            if (wrap && selected) {
                container.splice(container.indexOf(selected), 1, group);
                group.children = [selected];
                d.activeId = group.id;
            } else {
                addLayer(d, group);
            }
        });
    }
    function merge(id: string) {
        edit(id === 'merge-down' ? 'Merge Down' : 'Merge Visible', () => {
            const d = doc();
            const selected = requireLayer();
            const container = getContainer(d, selected.id)!;
            let layers: Layer[], target = d.layers, insertion = 0;

            if (id === 'merge-down') {
                const index = container.indexOf(selected);

                if (index <= 0) {
                    throw new Error('There is no layer below the selected layer.');
                }

                layers = container.slice(index - 1, index + 1);
                target = container;
                insertion = index - 1;
            } else {
                layers = d.layers.filter(layer => layer.visible);
            }

            const merged = createLayer(d.width, d.height, id === 'flatten' ? 'Background' : 'Merged');

            if (id === 'flatten') {
                merged.surface = canvas(d.width, d.height, '#ffffff');
                ctx(merged.surface).drawImage(composite(d), 0, 0);
                d.layers = [merged];
            } else {
                const parent = parentMatrix(d, layers[0]?.id || '');
                merged.surface = compositeLayers(layers, d.width, d.height, parent);
                merged.matrix = inverseMatrix(parent);

                for (const layer of layers) {
                    target.splice(target.indexOf(layer), 1);
                }

                target.splice(insertion, 0, merged);
            }

            d.activeId = merged.id;
        });
    }
    function maskCommand(id: string) {
        edit('Raster Mask', () => {
            const d = doc(), layer = requireLayer();

            if (layer.locked) {
                throw new Error('Unlock the layer first.');
            }
            if (id === 'mask-reveal' || id === 'mask-hide' || id === 'mask-selection') {
                if (id === 'mask-selection' && !d.selection) {
                    throw new Error('Make a selection first.');
                }

                layer.mask = id === 'mask-selection' ? copyCanvas(d.selection!) : canvas(d.width, d.height, id === 'mask-hide' ? undefined : '#ffffff');
                layer.maskMatrix = maskDocumentMatrix(d, layer);
                layer.maskEnabled = true;
                maskEditing.value = true;
            } else if (!layer.mask) {
                throw new Error('The layer does not have a raster mask.');
            } else if (id === 'mask-toggle') {
                layer.maskEnabled = !layer.maskEnabled;
            } else if (id === 'mask-apply') {
                rasterize(d, layer);
                maskEditing.value = false;
            } else {
                layer.mask = null;
                layer.maskMatrix = undefined;
                maskEditing.value = false;
            }
        });
    }
    function rotateLayer(id: string, wholeImage = false) {
        edit('Transform', () => {
            const d = doc();
            const angle = id.includes('-90') ? -90 : id.includes('180') ? 180 : 90;
            const flipX = id.endsWith('flip-x'), flipY = id.endsWith('flip-y');
            const radians = angle * Math.PI / 180;
            let matrix: Matrix = flipX ? [-1, 0, 0, 1, d.width, 0] : flipY ? [1, 0, 0, -1, 0, d.height] : [Math.cos(radians), Math.sin(radians), -Math.sin(radians), Math.cos(radians), 0, 0];

            if (!flipX && !flipY) {
                matrix[4] = angle === 90 ? d.height : angle === 180 ? d.width : 0;
                matrix[5] = angle === -90 ? d.width : angle === 180 ? d.height : 0;
            }

            const selected = wholeImage ? null : editable(d, true);

            if (selected) {
                const bounds = layerBounds(selected) || {x: 0, y: 0, width: d.width, height: d.height};
                const cx = bounds.x + bounds.width / 2, cy = bounds.y + bounds.height / 2;
                matrix[4] = matrix[5] = 0;
                matrix = multiply([1, 0, 0, 1, cx, cy], multiply(matrix, [1, 0, 0, 1, -cx, -cy]));
                matrix = localDelta(d, selected, matrix);
            }

            const inverse = new DOMMatrix(matrix).inverse();
            const inverseMatrix: Matrix = [inverse.a, inverse.b, inverse.c, inverse.d, inverse.e, inverse.f];
            const width = !flipX && !flipY && Math.abs(angle) === 90 && wholeImage ? d.height : d.width;
            const height = !flipX && !flipY && Math.abs(angle) === 90 && wholeImage ? d.width : d.height;

            const apply = (layers: Layer[]) => {
                for (const layer of layers) {
                    if (layer.kind === 'group' && wholeImage) {
                        layer.matrix = multiply(matrix, multiply(layer.matrix, inverseMatrix));
                        apply(layer.children);
                    } else {
                        layer.matrix = multiply(matrix, layer.matrix);
                    }
                    if (layer.mask) {
                        if (layer.maskMatrix) {
                            layer.maskMatrix = multiply(matrix, layer.maskMatrix);
                        } else {
                            layer.mask = transformedSurface(layer.mask, matrix, width, height);
                        }
                    }
                }
            };
            apply(wholeImage ? d.layers : [selected!]);

            if (wholeImage) {
                d.guides = d.guides.map(guide => {
                    const isX = guide.axis === 'x';
                    const p = new DOMPoint(isX ? guide.position : 0, isX ? 0 : guide.position).matrixTransform(new DOMMatrix(matrix));
                    const axis = Math.abs(isX ? matrix[0] : matrix[2]) > 0.5 ? 'x' : 'y';

                    return {axis, position: Math.round(axis === 'x' ? p.x : p.y)};
                });
                d.width = width;
                d.height = height;
            }

            d.selection = null;
        });

        if (wholeImage) {
            void attachNavigation();
        }
    }
    function handles(bounds: {
        x: number;
        y: number;
        width: number;
        height: number;
    }) {
        const { x, y, width: w, height: h } = bounds;

        return [{ x, y }, { x: x + w / 2, y }, { x: x + w, y }, { x: x + w, y: y + h / 2 }, { x: x + w, y: y + h }, { x: x + w / 2, y: y + h }, { x, y: y + h }, { x, y: y + h / 2 }];
    }
    function startTransform() {
        const layer = editable(doc(), true);
        transformBase = [...layer.matrix];
        transformMask = layer.mask;
        transformMaskMatrix = layer.maskMatrix;
        transformBounds = layerBounds(layer) || { x: 0, y: 0, width: doc().width, height: doc().height };
        Object.assign(transform, { active: true, x: transformBounds.x, y: transformBounds.y, width: 100, height: 100, angle: 0, skew: 0 });
        drawOverlay();
    }
    function transformMatrix(): Matrix {
        const b = transformBounds, cx = b.x + b.width / 2, cy = b.y + b.height / 2, r = transform.angle * Math.PI / 180;
        const rotation: Matrix = [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0];
        const scale: Matrix = [transform.width / 100, 0, Math.tan(transform.skew * Math.PI / 180), transform.height / 100, 0, 0];

        return multiply([1, 0, 0, 1, cx + transform.x - b.x, cy + transform.y - b.y], multiply(rotation, multiply(scale, [1, 0, 0, 1, -cx, -cy])));
    }
    function transformHandles() {
        const matrix = new DOMMatrix(transformMatrix());

        return handles(transformBounds).map(point => new DOMPoint(point.x, point.y).matrixTransform(matrix));
    }
    function previewTransform() {
        if (!transform.active || !current.value) {
            return;
        }

        const delta = localDelta(doc(), currentLayer(), transformMatrix());
        currentLayer().matrix = multiply(delta, transformBase);

        if (transformMask) {
            currentLayer().mask = transformMask;
            currentLayer().maskMatrix = transformMaskMatrix;
            transformLayerMask(currentLayer(), delta);
        }

        draw();
    }
    function applyTransform() {
        if (!transform.active) {
            return;
        }

        previewTransform();
        transform.active = false;
        checkpoint(doc(), 'Free Transform');
        stamp();
    }
    function cancelTransform() {
        if (!transform.active) {
            return;
        }

        currentLayer().matrix = transformBase;
        currentLayer().mask = transformMask;
        currentLayer().maskMatrix = transformMaskMatrix;
        transform.active = false;
        stamp();
    }
    function applyCrop() {
        const bounds = cropPreview.value;

        if (!bounds) {
            return;
        }

        attempt(() => edit('Crop', () => resize(doc(), bounds.width, bounds.height, false, -bounds.x, -bounds.y)));
        cropPreview.value = null;
        void attachNavigation();
    }
    function cancelCrop() {
        cropPreview.value = null; drawOverlay();
    }
    function addGuide(axis: 'x' | 'y', position: number) {
        edit('New Guide', () => doc().guides.push({ axis, position }));
    }
    function guideDialog() {
        openDialog('new-guide', 'New Guide', [{ key: 'axis', label: 'Orientation', type: 'select', options: [{ label: 'Vertical', value: 'x' }, { label: 'Horizontal', value: 'y' }] }, { key: 'position', label: 'Position (px)', min: 0, max: 16384 }], { axis: 'x', position: 100 }, () => addGuide(values.axis, Number(values.position)));
    }
    const commands: Record<string, () => void> = {
        new: newDocumentDialog, open: () => chooseFile(), place: () => chooseFile(true), save: saveProject, 'save-project': saveProject, 'save-psd': savePsdDialog, close: () => closeDocument(doc().id),
        'export-png': () => exportDialog('png'), 'export-jpeg': () => exportDialog('jpeg'), 'export-webp': () => exportDialog('webp'),
        undo: () => {
            historyTo(doc().historyIndex - 1);
        }, redo: () => {
            historyTo(doc().historyIndex + 1);
        },
        'undo-toggle': () => {
            const d = doc();
            const index = d.historyIndex;
            historyTo(lastToggle >= 0 ? lastToggle : index - 1);
            lastToggle = index;
        },
        copy: () => copy(), 'copy-merged': () => copy(true), cut: () => {
            copy();
            clearPixels();
        }, paste, clear: clearPixels,
        fill: () => fillDialog(), stroke: () => fillDialog(true), transform: startTransform,
        'image-size': () => resizeDialog(true), 'canvas-size': () => resizeDialog(false),
        'crop-selection': () => {
            if (!doc().selection) {
                throw new Error('Make a selection first.');
            }

            const bounds = selectionBounds(doc().selection!);

            if (bounds) {
                edit('Crop', () => resize(doc(), bounds.width, bounds.height, false, -bounds.x, -bounds.y));
                void attachNavigation();
            }
        },
        'new-layer': () => openDialog('new-layer', 'New Layer', [{ key: 'name', label: 'Name', type: 'text' }], { name: `Layer ${flatten(doc().layers).length + 1}` }, () => edit('New Layer', () => addDocumentLayer(doc(), createLayer(doc().width, doc().height, values.name)))),
        'new-group': () => createGroup(), 'group-layer': () => createGroup(true),
        'layer-copy': () => {
            copy();
            paste();
        }, duplicate: () => edit('Duplicate Layer', () => duplicateLayer(doc())), 'delete-layer': () => edit('Delete Layer', () => removeLayer(doc())),
        'rename-layer': () => openDialog('rename', 'Rename Layer', [{ key: 'name', label: 'Name', type: 'text' }], { name: requireLayer().name }, () => edit('Rename Layer', () => {
            requireLayer().name = String(values.name).trim() || 'Layer';
        })),
        rasterize: () => edit('Rasterize', () => rasterize(doc(), editable(doc(), true))), effects: effectsDialog, 'clear-effects': () => edit('Clear Layer Style', () => {
            requireLayer().effects = createLayer(1, 1).effects;
        }),
        clipping: () => edit('Clipping Mask', () => {
            const layer = requireLayer();
            layer.clipping = !layer.clipping;
        }),
        ungroup: () => edit('Ungroup', () => {
            const layer = requireLayer();

            if (layer.kind !== 'group') {
                throw new Error('Select a group first.');
            }

            const container = getContainer(doc(), layer.id)!;
            layer.children.forEach(child => transformLayer(child, layer.matrix));
            container.splice(container.indexOf(layer), 1, ...layer.children);
            doc().activeId = layer.children.at(-1)?.id || '';
        }),
        'merge-down': () => merge('merge-down'), 'merge-visible': () => merge('merge-visible'), flatten: () => merge('flatten'),
        'select-all': () => applySelection(canvas(doc().width, doc().height, '#ffffff')),
        deselect: () => applySelection(null), reselect: () => {
            if (previousSelection) {
                applySelection(previousSelection);
            }
        }, inverse: () => applySelection(invertSelection(doc().selection, doc().width, doc().height)),
        'select-transparency': () => applySelection(documentLayerPixels(doc(), currentLayer(), false)),
        'quick-mask': () => {
            quickMask.value = !quickMask.value;
            draw();
        },
        'last-filter': () => {
            if (!lastFilter) {
                throw new Error('Apply a filter first.');
            }

            applyFilter(lastFilter.id, lastFilter.values);
        },
        liquify: () => {
            currentLayer();
            selectTool('liquify');
            status.value = 'Paint to deform pixels. Select another tool to finish.';
        },
        'zoom-in': () => navigation?.zoomIn(), 'zoom-out': () => navigation?.zoomOut(), fit: () => navigation?.setFitMode('contain'), actual: () => navigation?.actualSize(),
        rulers: () => {
            showRulers.value = !showRulers.value;
            void nextTick(drawRulers);
        }, grid: () => {
            showGrid.value = !showGrid.value;
            drawOverlay();
        }, guides: () => {
            showGuides.value = !showGuides.value;
            drawOverlay();
        }, snap: () => {
            snap.value = !snap.value;
        },
        'new-guide': guideDialog, 'clear-guides': () => edit('Clear Guides', () => {
            doc().guides = [];
        }), 'reset-view': () => navigation?.reset(),
        fullscreen: () => {
            if (document.fullscreenElement) {
                void document.exitFullscreen().catch(showError);
            } else {
                void document.documentElement.requestFullscreen().catch(showError);
            }
        },
        'panel-history': () => {
            panels.history = !panels.history;
        }, 'panel-color': () => {
            panels.color = !panels.color;
        }, 'panel-navigator': () => {
            panels.navigator = !panels.navigator;
            void nextTick(draw);
        },
        'panel-layers': () => {
            panels.layers = true;
            activeTab.value = 'layers';
            sidebarCollapsed.value = false;
        }, 'panel-channels': () => {
            panels.layers = true;
            activeTab.value = 'channels';
            sidebarCollapsed.value = false;
        }, 'panel-paths': () => {
            panels.layers = true;
            activeTab.value = 'paths';
            sidebarCollapsed.value = false;
        },
        'reset-workspace': () => {
            Object.assign(panels, { history: true, color: true, layers: true, navigator: false });
            sidebarCollapsed.value = false;
            hidePanels.value = false;
            toolsWide.value = false;
        },
        shortcuts: () => {
            dialog.value = { id: 'shortcuts', title: 'Keyboard Shortcuts', fields: [], lines: ['Ctrl also means Command on macOS. Browser-reserved shortcuts may take precedence.', 'Space: temporary Hand. Ctrl+Space: temporary Zoom. Alt+wheel: zoom at cursor.', 'Shift+tool key: next tool in group. [ / ]: brush size. X: swap colors. D: default colors.', 'Enter: commit a path or transform. Escape: cancel. Tab: hide/show panels.', ...menus.flatMap(menu => menu.items.flatMap(item => [item, ...(item.children || [])])).filter(item => item.shortcut).map(item => `${item.label}    ${item.shortcut}`)] };
        },
        limitations: () => {
            dialog.value = { id: 'limitations', title: 'Local Feature Support', fields: [], lines: limitations };
        },
    };

    for (const id of Object.keys(filterSpecs)) {
        commands[id] = () => filterDialog(id);
    }

    for (const id of ['invert', 'desaturate', 'sharpen', 'emboss', 'edges']) {
        commands[id] = () => applyFilter(id);
    }

    for (const id of ['rotate90', 'rotate-90', 'rotate180', 'flip-x', 'flip-y']) {
        commands[id] = () => rotateLayer(id);
        commands[`image-${id}`] = () => rotateLayer(id, true);
    }

    for (const id of ['mask-reveal', 'mask-hide', 'mask-selection', 'mask-toggle', 'mask-apply', 'mask-delete']) {
        commands[id] = () => maskCommand(id);
    }

    for (const id of ['feather', 'expand-selection', 'contract-selection', 'border-selection']) {
        commands[id] = () => modifySelection(id);
    }

    function execute(id: string) {
        if (busy.value || transform.active) {
            return;
        }

        attempt(() => {
            if (!commands[id]) {
                throw new Error(`Unknown command: ${id}`);
            }

            commands[id]();
            void nextTick(updateThumbnails);
        });
    }
    function isDisabled(id: string) {
        if (busy.value || transform.active) {
            return true;
        }
        if (id === 'undo') {
            return !current.value || current.value.historyIndex === 0;
        }
        if (id === 'redo') {
            return !current.value || current.value.historyIndex >= current.value.history.length - 1;
        }
        if (id === 'paste') {
            return !current.value || !clipboard;
        }
        if (['open', 'new', 'shortcuts', 'limitations', 'fullscreen', 'reset-workspace'].includes(id) || id.startsWith('panel-')) {
            return false;
        }

        return !current.value;
    }
    function checked(id: string) {
        return ({ rulers: showRulers.value, grid: showGrid.value, guides: showGuides.value, snap: snap.value, 'quick-mask': quickMask.value, 'panel-history': panels.history, 'panel-color': panels.color, 'panel-navigator': panels.navigator })[id] || false;
    }
    function pointAt(event: {
        clientX: number;
        clientY: number;
    }) {
        const rect = viewport.value!.getBoundingClientRect();

        return navigation!.viewportToCanvas(event.clientX - rect.left, event.clientY - rect.top);
    }
    function snapPoint(point: Point): Point {
        if (!snap.value) {
            return point;
        }

        const d = doc(), threshold = 6 / (navState.value?.scale || 1);
        const close = (value: number, candidates: number[]) => candidates.find(candidate => Math.abs(candidate - value) < threshold) ?? value;

        return { x: close(point.x, [0, d.width / 2, d.width, ...d.guides.filter(g => g.axis === 'x').map(g => g.position), ...(showGrid.value ? [Math.round(point.x / 50) * 50] : [])]), y: close(point.y, [0, d.height / 2, d.height, ...d.guides.filter(g => g.axis === 'y').map(g => g.position), ...(showGrid.value ? [Math.round(point.y / 50) * 50] : [])]) };
    }
    function snapMove(bounds: { x: number; y: number; width: number; height: number } | undefined, dx: number, dy: number): Point {
        if (!snap.value || !bounds) {
            return {x: dx, y: dy};
        }

        const d = doc(), threshold = 6 / (navState.value?.scale || 1);
        const align = (axis: 'x' | 'y', delta: number) => {
            const origin = axis === 'x' ? bounds.x : bounds.y;
            const size = axis === 'x' ? bounds.width : bounds.height;
            const extent = axis === 'x' ? d.width : d.height;
            const edges = [origin + delta, origin + size / 2 + delta, origin + size + delta];
            const targets = [0, extent / 2, extent, ...d.guides.filter(guide => guide.axis === axis).map(guide => guide.position)];
            let correction = 0, distance = threshold;

            for (const edge of edges) {
                for (const target of [...targets, ...(showGrid.value ? [Math.round(edge / 50) * 50] : [])]) {
                    const offset = target - edge;

                    if (Math.abs(offset) < distance) {
                        correction = offset;
                        distance = Math.abs(offset);
                    }
                }
            }

            return delta + correction;
        };

        return {x: align('x', dx), y: align('y', dy)};
    }
    function layerBounds(layer: Layer) {
        const pixels = documentLayerPixels(doc(), layer, false);

        // Ignore nearly transparent fringe pixels for handles and snapping, with a fallback for faint artwork.
        return selectionBounds(pixels, 8) || selectionBounds(pixels);
    }
    function getTargetSurface(layer: Layer, state: DocumentState = doc()) {
        if (quickMask.value) {
            return maskPixels(state.selection || canvas(state.width, state.height, '#ffffff'));
        }
        if (maskEditing.value) {
            if (!layer.mask) {
                throw new Error('The selected layer has no mask.');
            }

            return maskPixels(layerMaskPixels(layer, state.width, state.height, parentMatrix(state, layer.id)));
        }

        return documentLayerPixels(state, { ...layer, mask: null }, false);
    }
    function replaceTargetPixels(state: DocumentState, layer: Layer, next: HTMLCanvasElement, selection = state.selection) {
        if (quickMask.value) {
            state.selection = pixelsMask(next);

            return;
        }
        if (maskEditing.value) {
            if (!layer.mask) {
                throw new Error('The selected layer has no mask.');
            }

            const target: Layer = { ...layer, kind: 'raster', matrix: identity(), surface: getTargetSurface(layer, state), mask: null, children: [] };
            replacePixels({ ...state, selection }, target, next);
            layer.mask = pixelsMask(target.surface);
            layer.maskMatrix = maskDocumentMatrix(state, layer);

            return;
        }

        const parent = parentMatrix(state, layer.id);
        const target = { ...layer, matrix: multiply(parent, layer.matrix), mask: null };
        replacePixels({ ...state, selection }, target, next);
        Object.assign(layer, { surface: target.surface, kind: target.kind, matrix: inverseMatrix(parent), text: undefined, vector: undefined, children: [] });
    }
    function maskDocumentMatrix(state: DocumentState, layer: Layer) {
        const matrix = inverseMatrix(parentMatrix(state, layer.id));

        return matrix.every((value, index) => value === identity()[index]) ? undefined : matrix;
    }
    function translatedSurface(source: HTMLCanvasElement, dx: number, dy: number) {
        const result = canvas(source.width, source.height);
        ctx(result).drawImage(source, Math.round(dx), Math.round(dy));

        return result;
    }
    function splitSelectedPixels(source: HTMLCanvasElement, selection: HTMLCanvasElement) {
        const surface = copyCanvas(source), remainder = copyCanvas(source);
        const selectedContext = ctx(surface), remainderContext = ctx(remainder);
        selectedContext.globalCompositeOperation = 'destination-in';
        selectedContext.drawImage(selection, 0, 0);
        remainderContext.globalCompositeOperation = 'destination-out';
        remainderContext.drawImage(selection, 0, 0);

        return { surface, remainder };
    }
    function moveSelectedPixels(layer: Layer, surface: HTMLCanvasElement, remainder: HTMLCanvasElement, selection: HTMLCanvasElement, dx: number, dy: number) {
        const d = doc(), result = copyCanvas(remainder);
        ctx(result).drawImage(surface, Math.round(dx), Math.round(dy));
        replaceTargetPixels(d, layer, result, null);
        d.selection = translatedSurface(selection, dx, dy);
    }
    function pointerDown(event: PointerEvent) {
        if (!current.value || !navigation || dialog.value || event.button === 2) {
            return;
        }

        event.preventDefault();
        viewport.value?.focus({preventScroll: true});
        groupPopup.value = -1;
        const start = pointAt(event), d = doc();
        (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
        const kind = spaceHeld ? controlHeld ? 'zoom' : 'hand' : event.button === 1 ? 'hand' : transform.active ? 'transform' : tool.value;
        const mode = event.shiftKey && event.altKey ? 'intersect' : event.shiftKey ? 'add' : event.altKey ? 'subtract' : options.selectionMode;

        if (selectionTools.includes(kind) && mode === 'replace' && !pendingPath.length && d.selection && start.x >= 0 && start.y >= 0 && start.x < d.width && start.y < d.height && ctx(d.selection).getImageData(Math.floor(start.x), Math.floor(start.y), 1, 1).data[3] > 0) {
            drag = { kind: 'move-selection', start, points: [start], client: { x: event.clientX, y: event.clientY }, before: snapshot(d) };

            return;
        }

        if (kind === 'zoom') {
            navigation.zoomToPoint((navState.value?.scale || 1) * (event.altKey || options.zoomOut ? 0.8 : 1.25), event.clientX, event.clientY);

            return;
        }
        if (kind === 'eyedropper') {
            if (start.x >= 0 && start.y >= 0 && start.x < d.width && start.y < d.height) {
                const pixel = ctx(composite(d)).getImageData(Math.floor(start.x), Math.floor(start.y), 1, 1).data;
                colors.foreground = `#${[...pixel.slice(0, 3)].map(value => value.toString(16).padStart(2, '0')).join('')}`;
            }

            return;
        }
        if ((kind === 'clone' || kind === 'heal') && event.altKey) {
            cloneSource = start;
            status.value = 'Source set. Paint to retouch.';
            drawOverlay();

            return;
        }
        if (kind === 'text') {
            attempt(() => textDialog(start));

            return;
        }
        if (kind === 'pen' || kind === 'polygon-select') {
            pendingPath.push(snapPoint(start));
            drawOverlay();

            return;
        }

        if (kind === 'wand') {
            attempt(() => applySelection(combineSelection(d.selection, wand(composite(d), start.x, start.y, options.tolerance, options.contiguous), mode), 'Magic Wand'));

            return;
        }
        if (kind === 'bucket') {
            attempt(() => edit('Paint Bucket', () => {
                const layer = currentLayer();
                replaceTargetPixels(d, layer, paint(getTargetSurface(layer), { type: 'fill', x: start.x, y: start.y, color: colors.foreground, opacity: options.opacity / 100, tolerance: options.tolerance / 255 }));
            }));

            return;
        }
        if (kind === 'move' && quickMask.value) {
            drag = { kind: 'move-selection', start, points: [start], client: { x: event.clientX, y: event.clientY }, before: snapshot(d) };
            drag.before.selection ||= canvas(d.width, d.height, '#ffffff');

            return;
        }
        if (kind === 'move' && options.autoSelect && !d.selection && !maskEditing.value) {
            const layer = hitLayer(d, start);

            if (layer) {
                d.activeId = layer.id;
                ancestors(d, layer.id).forEach(parent => {
 parent.expanded = true; 
});
                stamp();
            }
        }

        const guide = showGuides.value && kind === 'move' ? d.guides.findIndex(guide => Math.abs((guide.axis === 'x' ? start.x : start.y) - guide.position) < 4 / (navState.value?.scale || 1)) : -1;
        drag = { kind: guide >= 0 ? 'guide' : kind, start, points: [start], client: { x: event.clientX, y: event.clientY }, before: snapshot(d), mode, guide };

        if (drag.kind === 'hand') {
            drag.client = { x: event.clientX - (navState.value?.offsetX || 0), y: event.clientY - (navState.value?.offsetY || 0) };

            return;
        }
        if (drag.kind === 'rotate-view') {
            drag.rotation = navState.value?.rotation || 0;

            return;
        }
        if (drag.kind === 'guide') {
            return;
        }
        if (transform.active) {
            const points = transformHandles();
            const distances = points.map(point => Math.hypot(point.x - start.x, point.y - start.y));
            const nearest = Math.min(...distances);
            drag.handle = nearest < 10 / (navState.value?.scale || 1) ? distances.indexOf(nearest) : -1;
            drag.transform = { ...transform };
            drag.matrix = transformMatrix();
            const local = new DOMPoint(start.x, start.y).matrixTransform(new DOMMatrix(drag.matrix).inverse());
            const b = transformBounds;

            if (drag.handle < 0 && (local.x < b.x || local.y < b.y || local.x > b.x + b.width || local.y > b.y + b.height)) {
                const center = new DOMPoint(b.x + b.width / 2, b.y + b.height / 2).matrixTransform(new DOMMatrix(drag.matrix));
                drag.rotation = Math.atan2(start.y - center.y, start.x - center.x);
            }

            return;
        }
        if (brushTools.includes(kind) || kind === 'move' || kind === 'gradient' || kind === 'path-select') {
            try {
                const layer = currentLayer();
                drag.matrix = [...layer.matrix];

                if (kind === 'move') {
                    drag.bounds = (d.selection ? selectionBounds(d.selection) : layerBounds(layer)) || undefined;
                }

                if (kind === 'move' && d.selection) {
                    Object.assign(drag, splitSelectedPixels(getTargetSurface(layer), d.selection));
                }
                if (kind === 'path-select') {
                    if (!layer.vector) {
                        throw new Error('Select a shape or path layer.');
                    }

                    const matrix = new DOMMatrix(multiply(parentMatrix(d, layer.id), layer.matrix));
                    drag.vertex = layer.vector.points.findIndex(point => {
                        const visible = new DOMPoint(point.x, point.y).matrixTransform(matrix);

                        return Math.hypot(visible.x - start.x, visible.y - start.y) < 12 / (navState.value?.scale || 1);
                    });

                    if (drag.vertex < 0) {
                        throw new Error('Drag a visible path point.');
                    }
                } else if (brushTools.includes(kind) || kind === 'gradient') {
                    drag.surface = getTargetSurface(layer);
                }
                if ((kind === 'clone' || kind === 'heal') && !cloneSource) {
                    throw new Error('Alt-click to set a source point first.');
                }
            } catch (cause) {
                drag = null;
                showError(cause);

                return;
            }
        }
        if (brushTools.includes(kind)) {
            renderGesture();
        }
    }
    function renderGesture() {
        if (!drag || !current.value) {
            return;
        }

        const d = doc(), action = drag, currentPoint = action.points.at(-1)!;
        const kind = action.kind;

        if (kind === 'move-selection' && action.before.selection) {
            d.selection = translatedSurface(action.before.selection, currentPoint.x - action.start.x, currentPoint.y - action.start.y);
            drawOverlay();

            return;
        }
        if (brushTools.includes(kind) && action.surface) {
            const layer = currentLayer(), points = action.points, size = options.size;
            let result: HTMLCanvasElement;

            if (kind === 'eraser' && (maskEditing.value || quickMask.value)) {
                result = paint(action.surface, { type: 'brush', points, size, hardness: options.hardness, opacity: options.opacity / 100, color: colors.background });
            } else if (kind === 'brush' || kind === 'pencil') {
                result = paint(action.surface, kind === 'brush' ? { type: 'brush', points, size, hardness: options.hardness, opacity: options.opacity / 100, color: colors.foreground } : { type: 'pencil', points, size, opacity: options.opacity / 100, color: colors.foreground });
            } else if (kind === 'eraser') {
                result = erase(action.surface, points, size, options.hardness, options.opacity / 100);
            } else if (kind === 'clone' || kind === 'heal') {
                result = retouch(action.surface, { type: kind, points, sourceX: cloneSource!.x, sourceY: cloneSource!.y, size, hardness: options.hardness, opacity: options.opacity / 100 });
            } else if (kind === 'liquify') {
                result = liquify(action.surface, points, size, options.liquifyMode as 'push', options.opacity / 100, options.hardness);
            } else {
                result = brushFilter(action.surface, points, size, options.opacity / 100, kind, options.hardness);
            }

            const original = getLayer(action.before)!;
            Object.assign(layer, { ...original, matrix: [...original.matrix] });
            replaceTargetPixels(d, layer, result);

            draw();

            return;
        }
        if (['marquee', 'ellipse-select', 'lasso'].includes(kind)) {
            const selection = selectShape(d.width, d.height, kind === 'marquee' ? 'rectangle' : kind === 'ellipse-select' ? 'ellipse' : 'lasso', kind === 'lasso' ? action.points : [action.start, currentPoint]);
            d.selection = combineSelection(action.before.selection, selection, action.mode!);
            drawOverlay();

            return;
        }
        if (kind === 'move') {
            const layer = currentLayer();
            const delta = snapMove(action.bounds, currentPoint.x - action.start.x, currentPoint.y - action.start.y);
            const dx = delta.x, dy = delta.y;
            const original = getLayer(action.before)!;

            if (!dx && !dy) {
                Object.assign(layer, { ...original, matrix: [...original.matrix] });
                d.selection = action.before.selection;
                draw();

                return;
            }

            if (action.surface && action.remainder && action.before.selection) {
                moveSelectedPixels(layer, action.surface, action.remainder, action.before.selection, dx, dy);
                draw();

                return;
            }

            const matrix = localDelta(d, layer, [1, 0, 0, 1, dx, dy]);

            if (maskEditing.value && original.mask) {
                layer.mask = original.mask;
                layer.maskMatrix = original.maskMatrix;
                transformLayerMask(layer, matrix);
                draw();

                return;
            }

            layer.matrix = multiply(matrix, action.matrix!);
            const originalMask = original.mask;

            if (originalMask) {
                layer.mask = originalMask;
                layer.maskMatrix = original.maskMatrix;
                transformLayerMask(layer, matrix);
            }

            draw();

            return;
        }
        if (kind === 'path-select') {
            const layer = currentLayer();

            if (layer.vector && action.vertex !== undefined && action.vertex >= 0) {
                const inverse = new DOMMatrix(multiply(parentMatrix(d, layer.id), layer.matrix)).inverse();
                const p = new DOMPoint(currentPoint.x, currentPoint.y).matrixTransform(inverse);
                layer.vector = { ...layer.vector, points: layer.vector.points.map((point, index) => index === action.vertex ? { x: p.x, y: p.y } : point) };
                draw();
            }

            return;
        }
        if (kind === 'guide') {
            const guide = d.guides[action.guide!];
            guide.position = guide.axis === 'x' ? currentPoint.x : currentPoint.y;
            drawOverlay();

            return;
        }
        if (kind === 'crop' || shapeTools.includes(kind) || kind === 'gradient' || kind.startsWith('guide-new')) {
            drawOverlay();
            const c = ctx(overlayCanvas.value!);
            c.strokeStyle = '#ffffff';
            c.lineWidth = 1 / (navState.value?.scale || 1);
            c.setLineDash([4, 4]);

            if (kind === 'gradient') {
                c.beginPath();
                c.moveTo(action.start.x, action.start.y);
                c.lineTo(currentPoint.x, currentPoint.y);
                c.stroke();
            } else {
                c.strokeRect(action.start.x, action.start.y, currentPoint.x - action.start.x, currentPoint.y - action.start.y);
            }

            return;
        }
    }
    function pointerMove(event: PointerEvent) {
        const bounds = viewport.value?.getBoundingClientRect();

        if (bounds) {
            cursor.x = event.clientX - bounds.left; cursor.y = event.clientY - bounds.top; cursor.visible = true;
        }
        if (!drag || !navigation) {
            return;
        }

        const point = pointAt(event);

        if (drag.kind === 'hand') {
            navigation.setPan(event.clientX - drag.client.x, event.clientY - drag.client.y);

            return;
        }
        if (drag.kind === 'rotate-view') {
            navigation.setRotation((drag.rotation || 0) + (event.clientX - drag.client.x) / 2);

            return;
        }
        if (drag.kind === 'transform') {
            const initial = drag.transform!, b = transformBounds;

            if ((drag.handle ?? -1) >= 0) {
                const handle = drag.handle!, points = handles(b), matrix = new DOMMatrix(drag.matrix!);
                const origin = points[handle], center = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
                const anchor = event.altKey ? center : points[(handle + 4) % 8];
                const fixed = new DOMPoint(anchor.x, anchor.y).matrixTransform(matrix);
                const grabbed = new DOMPoint(origin.x, origin.y).matrixTransform(matrix);
                const dx = grabbed.x + point.x - drag.start.x - fixed.x, dy = grabbed.y + point.y - drag.start.y - fixed.y;
                const angle = initial.angle * Math.PI / 180, cos = Math.cos(angle), sin = Math.sin(angle), skew = Math.tan(initial.skew * Math.PI / 180);
                const resizeX = origin.x !== anchor.x, resizeY = origin.y !== anchor.y;
                let width = resizeX ? (cos * dx + sin * dy - skew * (origin.y - anchor.y)) / (origin.x - anchor.x) : initial.width / 100;
                let height = resizeY ? (-sin * dx + cos * dy) / (origin.y - anchor.y) : initial.height / 100;

                if (event.shiftKey) {
                    const xRatio = width / (initial.width / 100), yRatio = height / (initial.height / 100);
                    const ratio = !resizeX ? yRatio : !resizeY || Math.abs(xRatio - 1) >= Math.abs(yRatio - 1) ? xRatio : yRatio;
                    width = initial.width / 100 * ratio;
                    height = initial.height / 100 * ratio;
                }

                width = (width < 0 ? -1 : 1) * Math.max(1 / b.width, Math.abs(width));
                height = (height < 0 ? -1 : 1) * Math.max(1 / b.height, Math.abs(height));
                transform.width = width * 100;
                transform.height = height * 100;
                const anchorX = width * (anchor.x - center.x) + skew * (anchor.y - center.y), anchorY = height * (anchor.y - center.y);
                transform.x = fixed.x - (cos * anchorX - sin * anchorY) - b.width / 2;
                transform.y = fixed.y - (sin * anchorX + cos * anchorY) - b.height / 2;
            } else if (drag.rotation !== undefined) {
                const center = new DOMPoint(b.x + b.width / 2, b.y + b.height / 2).matrixTransform(new DOMMatrix(drag.matrix!));
                const angle = Math.atan2(point.y - center.y, point.x - center.x) - drag.rotation;
                transform.angle = initial.angle + Math.atan2(Math.sin(angle), Math.cos(angle)) * 180 / Math.PI;

                if (event.shiftKey) {
                    transform.angle = Math.round(transform.angle / 15) * 15;
                }
            } else {
                transform.x = initial.x + point.x - drag.start.x;
                transform.y = initial.y + point.y - drag.start.y;
            }

            previewTransform();

            return;
        }
        if (event.shiftKey && ['marquee', 'ellipse-select', 'rectangle', 'ellipse', 'crop'].includes(drag.kind)) {
            const size = Math.max(Math.abs(point.x - drag.start.x), Math.abs(point.y - drag.start.y));
            point.x = drag.start.x + Math.sign(point.x - drag.start.x) * size;
            point.y = drag.start.y + Math.sign(point.y - drag.start.y) * size;
        }

        drag.points.push(point);

        if (performance.now() - lastStrokeRender > 32 || !brushTools.includes(drag.kind)) {
            attempt(renderGesture);
            lastStrokeRender = performance.now();
        }
    }
    function addShape(kind: string, points: Point[]) {
        const d = doc(), layer = createLayer(d.width, d.height, kind === 'pen' ? 'Shape' : kind.charAt(0).toUpperCase() + kind.slice(1));
        layer.kind = 'shape';
        layer.vector = { kind: kind === 'pen' ? 'path' : kind as VectorData['kind'], points: points.map(point => ({ ...point })), fill: options.fillShape ? colors.foreground : 'transparent', stroke: colors.background, strokeWidth: Number(options.strokeWidth), closed: kind !== 'line' };

        if (kind === 'polygon') {
            const [a, b] = points;
            const radius = Math.hypot(b.x - a.x, b.y - a.y);
            layer.vector.points = Array.from({ length: Math.max(3, Math.min(20, Number(options.sides))) }, (_, index) => ({ x: a.x + radius * Math.cos(index * 2 * Math.PI / Number(options.sides) - Math.PI / 2), y: a.y + radius * Math.sin(index * 2 * Math.PI / Number(options.sides) - Math.PI / 2) }));
        }

        addDocumentLayer(d, layer);
    }
    function addDocumentLayer(state: EditorDocument, layer: Layer) {
        addLayer(state, layer);
        transformLayer(layer, inverseMatrix(parentMatrix(state, layer.id)));
    }
    function pointerUp() {
        if (!drag || !current.value) {
            return;
        }

        const action = drag, d = doc();
        attempt(() => {
            if (['hand', 'rotate-view', 'transform'].includes(action.kind)) {
                return;
            }

            const end = action.points.at(-1)!;

            if (['move', 'move-selection'].includes(action.kind) && Math.round(end.x - action.start.x) === 0 && Math.round(end.y - action.start.y) === 0) {
                Object.assign(d, snapshot(action.before));

                return;
            }

            renderGesture();

            if (shapeTools.includes(action.kind)) {
                addShape(action.kind, [action.start, end]);
            }
            if (action.kind === 'gradient') {
                const layer = currentLayer();
                replaceTargetPixels(d, layer, paint(action.surface!, { type: 'gradient', startX: action.start.x, startY: action.start.y, endX: end.x, endY: end.y, startColor: colors.foreground, endColor: colors.background, opacity: options.opacity / 100 }));
            }
            if (action.kind === 'crop') {
                const x = Math.max(0, Math.floor(Math.min(action.start.x, end.x))), y = Math.max(0, Math.floor(Math.min(action.start.y, end.y)));
                const w = Math.min(d.width, Math.ceil(Math.max(end.x, action.start.x))) - x, h = Math.min(d.height, Math.ceil(Math.max(end.y, action.start.y))) - y;

                if (w < 1 || h < 1) {
                    return;
                }

                cropPreview.value = { x, y, width: w, height: h };

                return;
            }
            if (action.kind.startsWith('guide-new')) {
                const axis = action.kind.endsWith('x') ? 'x' : 'y';
                d.guides.push({ axis, position: axis === 'x' ? end.x : end.y });
            }
            if (action.kind === 'guide') {
                d.guides = d.guides.filter(guide => guide.position >= 0 && guide.position <= (guide.axis === 'x' ? d.width : d.height));
            }
            if (['marquee', 'ellipse-select', 'lasso', 'move-selection'].includes(action.kind)) {
                previousSelection = action.before.selection;
            }

            checkpoint(d, action.kind === 'move-selection' ? 'Move Selection' : action.kind === 'guide' ? 'Move Guide' : action.kind.startsWith('guide-new') ? 'New Guide' : activeTool.value.name);
            lastToggle = -1;
        });
        drag = null;
        stamp();
        updateThumbnails();
    }
    function cancelGesture() {
        if (drag && !['hand', 'rotate-view', 'transform'].includes(drag.kind)) {
            Object.assign(doc(), snapshot(drag.before));
        }

        drag = null;
        pendingPath = [];
        stamp();
    }
    function finishPath() {
        if (pendingPath.length < 2) {
            return;
        }

        const points = pendingPath.slice();

        if (tool.value === 'polygon-select') {
            applySelection(combineSelection(doc().selection, selectShape(doc().width, doc().height, 'lasso', points), options.selectionMode));
        } else {
            edit('Pen', () => addShape('pen', points));
        }

        pendingPath = [];
        drawOverlay();
    }
    function rulerDown(event: PointerEvent, axis: 'x' | 'y') {
        if (!current.value || !navigation || transform.active) {
            return;
        }

        event.stopPropagation();
        event.preventDefault();
        viewport.value?.focus({preventScroll: true});
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        const start = pointAt(event);
        drag = { kind: `guide-new-${axis}`, start, points: [start], client: { x: event.clientX, y: event.clientY }, before: snapshot(doc()) };
    }
    function wheel(event: WheelEvent) {
        if (!navigation) {
            return;
        }

        event.preventDefault();

        if (event.altKey || event.metaKey) {
            navigation.zoomToPoint((navState.value?.scale || 1) * Math.exp(-event.deltaY * 0.002), event.clientX, event.clientY);
        } else {
            navigation.setPan((navState.value?.offsetX || 0) - (event.ctrlKey ? event.deltaY : event.deltaX), (navState.value?.offsetY || 0) - (event.ctrlKey ? 0 : event.deltaY));
        }
    }
    function setZoom(value: unknown) {
        navigation?.setZoom(Math.max(0.01, Math.min(32, Number(value) / 100)));
    }
    function historyTo(index: number) {
        if (transform.active) {
            return;
        }

        attempt(() => {
            restoreHistory(doc(), index);
            maskEditing.value = false;
            stamp();
            updateThumbnails();

            if (navState.value?.canvasWidth !== doc().width || navState.value?.canvasHeight !== doc().height) {
                void attachNavigation();
            }
        });
    }
    function keyDown(event: KeyboardEvent) {
        controlHeld = event.ctrlKey || event.metaKey;
        const element = event.target as HTMLElement;

        if (element?.closest?.('input, textarea, select, [contenteditable="true"], [role="menu"], [role="dialog"]') || dialog.value) {
            return;
        }
        if (event.code === 'Space') {
            event.preventDefault();
            spaceHeld = true;

            return;
        }

        const key = event.key.toLowerCase(), mod = event.ctrlKey || event.metaKey;

        if (key === 'escape') {
            event.preventDefault();

            if (transform.active) {
                cancelTransform();
            } else if (cropPreview.value) {
                cancelCrop();
            } else {
                cancelGesture();
            }

            return;
        }
        if (key === 'enter') {
            if (transform.active) {
                applyTransform();
            } else if (cropPreview.value) {
                applyCrop();
            } else {
                attempt(finishPath);
            }

            return;
        }
        if (key === 'tab') {
            event.preventDefault();
            hidePanels.value = !hidePanels.value;

            return;
        }
        if (transform.active) {
            if (key.startsWith('arrow')) {
                event.preventDefault();
                const step = event.shiftKey ? 10 : 1;
                transform.x += key === 'arrowright' ? step : key === 'arrowleft' ? -step : 0;
                transform.y += key === 'arrowdown' ? step : key === 'arrowup' ? -step : 0;
                previewTransform();
            }

            return;
        }

        let command = '';

        if (mod) {
            const mapping: Record<string, string> = { o: 'open', n: 'new', s: event.shiftKey ? 'save-psd' : 'save', z: event.shiftKey ? 'redo' : event.altKey ? 'undo' : 'undo-toggle', y: 'redo', a: 'select-all', d: event.shiftKey ? 'reselect' : 'deselect', i: event.altKey ? 'image-size' : event.shiftKey ? 'inverse' : 'invert', j: 'layer-copy', e: event.shiftKey ? 'merge-visible' : 'merge-down', g: event.altKey ? 'clipping' : 'group-layer', r: 'rulers', ';': event.shiftKey ? 'snap' : 'guides', "'": 'grid', '0': 'fit', '1': 'actual', '=': 'zoom-in', '+': 'zoom-in', '-': 'zoom-out', t: 'transform', l: 'levels', m: 'curves', u: event.shiftKey ? 'desaturate' : 'hue-saturation', b: 'color-balance', c: event.altKey ? 'canvas-size' : event.shiftKey ? 'copy-merged' : 'copy', x: 'cut', w: event.altKey ? 'close' : '', f: event.altKey ? 'last-filter' : '' };
            command = mapping[key] || '';

            if (key === 'n' && event.shiftKey) {
                command = 'new-layer';
            }
            if (key === 'v' && clipboard) {
                command = 'paste';
            }
        } else {
            if (key === 'delete' || key === 'backspace') {
                command = 'clear';
            } else if (key === 'f5' && event.shiftKey) {
                command = 'fill';
            } else if (key === 'q') {
                command = 'quick-mask';
            } else if (key === 'f') {
                command = 'fullscreen';
            } else if (key === 'x') {
                swapColors();
            } else if (key === 'd') {
                resetColors();
            } else if (key === '[' || key === ']') {
                options.size = Math.max(1, Math.min(500, options.size + (key === '[' ? -5 : 5)));
            } else if (key.startsWith('arrow') && current.value) {
                event.preventDefault();
                const step = event.shiftKey ? 10 : 1;
                const dx = key === 'arrowright' ? step : key === 'arrowleft' ? -step : 0;
                const dy = key === 'arrowdown' ? step : key === 'arrowup' ? -step : 0;

                if (quickMask.value || selectionTools.includes(tool.value) && doc().selection) {
                    attempt(() => applySelection(translatedSurface(doc().selection || canvas(doc().width, doc().height, '#ffffff'), dx, dy), 'Move Selection'));

                    return;
                }

                attempt(() => edit('Nudge', () => {
                    const layer = currentLayer(), selection = doc().selection;

                    if (selection) {
                        const { surface, remainder } = splitSelectedPixels(getTargetSurface(layer), selection);
                        moveSelectedPixels(layer, surface, remainder, selection, dx, dy);

                        return;
                    }

                    const delta = localDelta(doc(), layer, [1, 0, 0, 1, dx, dy]);

                    if (maskEditing.value && layer.mask) {
                        transformLayerMask(layer, delta);

                        return;
                    }

                    transformLayer(layer, delta);
                }));
            } else {
                const group = toolGroups.find(group => group.some(item => item.key.toLowerCase() === key));

                if (group) {
                    const index = group.findIndex(item => item.id === tool.value);
                    selectTool(group[event.shiftKey ? (index + 1) % group.length : Math.max(0, index)].id);
                }
            }
        }
        if (command && !isDisabled(command)) {
            event.preventDefault();
            execute(command);
        }
    }
    function keyUp(event: KeyboardEvent) {
        if (event.code === 'Space') {
            spaceHeld = false;
        }

        controlHeld = event.ctrlKey || event.metaKey;
    }
    function pasteEvent(event: ClipboardEvent) {
        if ((event.target as HTMLElement)?.closest?.('input,textarea,[contenteditable]')) {
            return;
        }

        const files = [...(event.clipboardData?.files || [])];

        if (files.length) {
            event.preventDefault();
            void openFiles(files, !!current.value);
        }
    }
    function unload(event: BeforeUnloadEvent) {
        if (documents.value.some(item => item.version !== item.savedVersion)) {
            event.preventDefault();
            event.returnValue = '';
        }
    }
    function updateDialogValue(key: string, value: unknown) {
        values[key] = value;
        updateFilterPreview();
    }
    function setOption(key: string, value: unknown) {
        const ranges: Record<string, [number, number]> = { size: [1, 500], hardness: [0, 1], opacity: [0, 100], tolerance: [0, 255], strokeWidth: [0, 100], sides: [3, 20], fontSize: [1, 1000], leading: [0.5, 4] };

        if (ranges[key]) {
            const number = Number(value);

            if (!Number.isFinite(number)) {
                return;
            }

            value = Math.max(ranges[key][0], Math.min(ranges[key][1], number));
        }

        (options as Record<string, unknown>)[key] = value;

        if (tool.value === 'text' && activeLayer.value?.kind === 'text' && ['font', 'fontSize'].includes(key)) {
            attempt(() => edit('Type', () => {
                const layer = requireLayer();

                if (layer.locked) {
                    throw new Error('Unlock the text layer first.');
                }
                if (key === 'font') {
                    layer.text!.family = String(value);
                } else {
                    layer.text!.size = Number(value);
                }
            }));
        }
    }
    function setColor(key: string, value: unknown) {
        if (/^#[0-9a-f]{6}$/i.test(String(value))) {
            (colors as Record<string, unknown>)[key] = String(value);

            if (key === 'foreground' && tool.value === 'text' && activeLayer.value?.kind === 'text') {
                attempt(() => edit('Type', () => {
                    const layer = requireLayer();

                    if (layer.locked) {
                        throw new Error('Unlock the text layer first.');
                    }

                    layer.text!.color = String(value);
                }));
            }
        }
    }
    function setTransform(key: string, value: unknown) {
        const number = Number(value);

        if (Number.isFinite(number)) {
            if ((key === 'width' || key === 'height') && Math.abs(number) < 0.01) {
                error.value = 'Transform width and height must be nonzero.';

                return;
            }
            if (key === 'skew' && Math.abs(number) >= 89) {
                error.value = 'Use a skew angle between −89° and 89°.';

                return;
            }

            error.value = '';
            (transform as Record<string, unknown>)[key] = number;
            previewTransform();
        }
    }
    function selectChannel(value: string) {
        channel.value = value;
        draw();
    }
    function navigateAt(event: PointerEvent) {
        if (!navigation || !navigatorCanvas.value || !current.value) {
            return;
        }

        const rect = navigatorCanvas.value.getBoundingClientRect();
        const scale = Math.min(rect.width / doc().width, rect.height / doc().height);
        const x = (event.clientX - rect.left - (rect.width - doc().width * scale) / 2) / scale;
        const y = (event.clientY - rect.top - (rect.height - doc().height * scale) / 2) / scale;
        navigation.setPan((doc().width / 2 - x) * (navState.value?.scale || 1), (doc().height / 2 - y) * (navState.value?.scale || 1));
    }
    function duplicatePath() {
        execute('duplicate');
    }
    function pathToSelection(id: string) {
        selectLayer(id);
        execute('select-transparency');
    }
    function dismissError() {
        error.value = '';
    }
    const cleanups: (() => void)[] = [];
    onMounted(() => {
        const on = (target: EventTarget, type: string, handler: EventListener) => {
            target.addEventListener(type, handler);
            cleanups.push(() => target.removeEventListener(type, handler));
        };
        on(window, 'keydown', keyDown as EventListener);
        on(window, 'keyup', keyUp as EventListener);
        on(window, 'paste', pasteEvent as EventListener);
        on(window, 'beforeunload', unload as EventListener);
        on(window, 'blur', () => {
            spaceHeld = false;
            controlHeld = false;
        });
        const app = document.getElementById('app')!;
        dropzone = createDropzone(app, {
            openOnClick: false, multiple: true, accept: fileAccept.split(','), generateImageThumbnail: false, maxSize: 128 * 1024 * 1024,
            onError: failure => showError(failure.message), onChange: state => {
                if (state.files.length) {
                    const files = state.files.map(entry => entry.file);
                    dropzone?.clearFiles();
                    void openFiles(files, !!current.value);
                }
            }
        });
    });
    onBeforeUnmount(() => {
        navigationGeneration++;
        navigation?.destroy();
        dropzone?.destroy();
        cleanups.forEach(cleanup => cleanup());
        cancelAnimationFrame(frameRequest);
    });
    watch([sidebarCollapsed, hidePanels], () => {
        frameRequest = requestAnimationFrame(drawRulers);
    });

    return {
        documents, activeId, revision, current, activeLayer, rows, tool, activeTool, groupTool, selectGroupTool, groupPopup, toolGroups, selectTool, openToolGroup, options, colors, swapColors, resetColors,
        panels, activeTab, channel, maskEditing, showRulers, showGrid, showGuides, snap, quickMask, sidebarCollapsed, toolsWide, hidePanels, error, status, busy, viewport, artCanvas, overlayCanvas, rulerX, rulerY, navigatorCanvas, navState, stageStyle, thumbnails, fonts,
        menus, blendModes, brushTools, shapeTools, selectionTools, dialog, values, dialogPreview, dialogFields, cursor, transform, cropPreview, applyCrop, cancelCrop,
        execute, isDisabled, checked, selectLayer, toggleVisible, toggleLock, toggleGroup, setOpacity, setBlend, dragLayer, dropLayer,
        newDocumentDialog, usePreset, chooseFile, openFiles, closeDocument, switchDocument, closeDialog, confirmDialog, textDialog, updateDialogValue, setOption, setColor,
        pointerDown, pointerMove, pointerUp, cancelGesture, finishPath, rulerDown, wheel, setZoom, historyTo, setTransform, applyTransform, cancelTransform, selectChannel, navigateAt, duplicatePath, pathToSelection, dismissError
    };
}
