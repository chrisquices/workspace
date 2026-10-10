import {computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch} from 'vue';
import {createImage} from 'workspace-packages/ui-interactions/image';
import type {ImageEngine, ImageState} from 'workspace-packages/ui-interactions/image';
import {createDropzone} from 'workspace-packages/ui-interactions/dropzone';
import type {DropzoneEngine} from 'workspace-packages/ui-interactions/dropzone';
import {addLayer, blendModes, canvas, checkpoint, composite, compositeLayers, content, copyCanvas, createDocument, createLayer, ctx, duplicateLayer, editable, flatten, getContainer, getLayer, identity, layerPixels, moveLayer, multiply, rasterize, removeLayer, replacePixels, resize, restoreHistory, snapshot, transact} from './model';
import type {EditorDocument, Layer, Matrix, Point, VectorData, DocumentState} from './model';
import {blur, brushFilter, combineSelection, erase, filterPixels, invertSelection, liquify, paint, retouch, selectShape, selectionBounds, selectionOutline, wand} from './pixels';
import {download, exportImage, exportProject, exportPsd, fileAccept, importFile, psdNotice} from './formats';
import {brushTools, filterSpecs, limitations, menus, selectionTools, shapeTools, toolGroups} from './catalog';
import type {FieldSpec, Tool} from './catalog';

export function useEditor() {
    const documents = shallowRef<EditorDocument[]>([]);
    const activeId = ref('');
    const revision = ref(0);
    const current = computed(() => {void revision.value; const doc = documents.value.find(item => item.id === activeId.value); return doc ? {...doc} : null;});
    const doc = (): EditorDocument => {const value = documents.value.find(item => item.id === activeId.value); if (!value) {throw new Error('Create or open a document first.');} return value;};
    const activeLayer = computed(() => current.value ? getLayer(current.value) : undefined);
    const rows = computed(() => current.value ? flatten(current.value.layers) : []);
    const tool = ref('move');
    const selectedTools = reactive(toolGroups.map(group => group[0].id));
    const activeTool = computed(() => toolGroups.flat().find(item => item.id === tool.value) || {id: tool.value, name: 'Liquify', key: '', icon: 'Waves'});
    const groupPopup = ref(-1);
    const colors = reactive({foreground: '#000000', background: '#ffffff'});
    const options = reactive({size: 25, hardness: 0.75, opacity: 100, tolerance: 32, contiguous: true, selectionMode: 'replace',
        strokeWidth: 2, fillShape: true, sides: 5, font: 'Arial', fontSize: 48, bold: false, italic: false, align: 'left', leading: 1.2,
        autoSelect: true, controls: true, pressure: true, liquifyMode: 'push', zoomOut: false});
    const panels = reactive({history: true, color: true, navigator: false, layers: true});
    const activeTab = ref('layers');
    const channel = ref('RGB');
    const maskEditing = ref(false);
    const showRulers = ref(true), showGrid = ref(false), showGuides = ref(true), snap = ref(true), quickMask = ref(false);
    const sidebarCollapsed = ref(false), toolsWide = ref(false), hidePanels = ref(false);
    const error = ref(''), status = ref('Open a local file or create a new document.'), busy = ref(false);
    const viewport = ref<HTMLElement | null>(null), artCanvas = ref<HTMLCanvasElement | null>(null), overlayCanvas = ref<HTMLCanvasElement | null>(null);
    const rulerX = ref<HTMLCanvasElement | null>(null), rulerY = ref<HTMLCanvasElement | null>(null), navigatorCanvas = ref<HTMLCanvasElement | null>(null);
    const navState = shallowRef<ImageState | null>(null);
    const stageStyle = computed(() => ({width: `${current.value?.width ?? 0}px`, height: `${current.value?.height ?? 0}px`, transform: `translate(-50%, -50%) ${navState.value?.transform ?? ''}`}));
    let navigation: ImageEngine | null = null, dropzone: DropzoneEngine | null = null;
    let clipboard: HTMLCanvasElement | null = null, previousSelection: HTMLCanvasElement | null = null;
    let cloneSource: Point | null = null, spaceHeld = false, controlHeld = false, lastToggle = -1;
    let lastFilter: {id: string; values: Record<string, number>} | null = null;
    let drag: {kind: string; points: Point[]; start: Point; client: Point; before: DocumentState; surface?: HTMLCanvasElement; matrix?: Matrix; mode?: string; vertex?: number; guide?: number; handle?: number} | null = null;
    let pendingPath: Point[] = [], frameRequest = 0, lastStrokeRender = 0;
    const thumbnails = reactive<Record<string, string>>({});
    const fonts = ref(['Arial', 'Verdana', 'Georgia', 'Times New Roman', 'Courier New', 'Segoe UI']);
    const dialog = shallowRef<{id: string; title: string; fields: FieldSpec[]; message?: string; lines?: string[]; confirm?: string; onConfirm?: () => Promise<void> | void} | null>(null);
    const values = reactive<Record<string, any>>({});
    const dialogPreview = ref('');
    const transform = reactive({active: false, x: 0, y: 0, width: 100, height: 100, angle: 0, skew: 0});
    let transformBase: Matrix = identity(), transformBounds = {x: 0, y: 0, width: 1, height: 1};
    const stamp = () => {revision.value++; draw();};
    const showError = (cause: unknown) => {error.value = cause instanceof Error ? cause.message : String(cause);};
    const attempt = (operation: () => void) => {try {operation(); error.value = '';} catch (cause) {showError(cause);}};
    const edit = (label: string, operation: () => void) => {transact(doc(), label, operation); lastToggle = -1; stamp();};
    const currentLayer = () => editable(doc());
    const requireLayer = () => {const layer = getLayer(doc()); if (!layer) {throw new Error('Select a layer first.');} return layer;};
    function selectTool(id: string) {
        if (transform.active) {return;}
        tool.value = id; groupPopup.value = -1; pendingPath = [];
        const index = toolGroups.findIndex(group => group.some(item => item.id === id));
        if (index >= 0) {selectedTools[index] = id;}
        status.value = id === 'clone' || id === 'heal' ? 'Alt-click to set the source, then paint.' : id === 'pen' || id === 'polygon-select' ? 'Click to add points. Enter or double-click finishes; Escape cancels.' : id === 'path-select' ? 'Drag a path point to edit its position.' : '';
        drawOverlay();
    }
    function groupTool(index: number): Tool {return toolGroups[index].find(item => item.id === selectedTools[index]) || toolGroups[index][0];}
    function openToolGroup(index: number) {groupPopup.value = groupPopup.value === index ? -1 : index;}
    function swapColors() {[colors.foreground, colors.background] = [colors.background, colors.foreground];}
    function resetColors() {colors.foreground = '#000000'; colors.background = '#ffffff';}
    function selectLayer(id: string, mask = false) {doc().activeId = id; maskEditing.value = mask; stamp();}
    function toggleVisible(id: string) {attempt(() => edit('Layer Visibility', () => {const layer = getLayer(doc(), id)!; layer.visible = !layer.visible;}));}
    function toggleLock() {attempt(() => edit('Lock Layer', () => {const layer = requireLayer(); layer.locked = !layer.locked;}));}
    function toggleGroup(id: string) {const layer = getLayer(doc(), id); if (layer) {layer.expanded = !layer.expanded; stamp();}}
    function setOpacity(value: unknown) {attempt(() => edit('Layer Opacity', () => {requireLayer().opacity = Math.max(0, Math.min(1, Number(value) / 100));}));}
    function setBlend(value: unknown) {attempt(() => edit('Blending Mode', () => {requireLayer().blend = String(value) as Layer['blend'];}));}
    function reorderLayer(source: string, target: string, inside = false) {attempt(() => edit('Move Layer', () => moveLayer(doc(), source, target, inside)));}
    function dragLayer(event: DragEvent, id: string) {event.dataTransfer?.setData('application/x-photopea-layer', id);}
    function dropLayer(event: DragEvent, id: string) {event.preventDefault(); const source = event.dataTransfer?.getData('application/x-photopea-layer'); if (source) {reorderLayer(source, id, event.shiftKey);}}
    function updateThumbnails() {
        if (!current.value) {return;}
        for (const {layer} of rows.value) {
            const result = canvas(48, 32); const c = ctx(result);
            c.drawImage(layerPixels(layer, doc().width, doc().height), 0, 0, 48, 32); thumbnails[layer.id] = result.toDataURL();
        }
    }
    function renderSource() {
        const documentState = doc();
        let output = composite(documentState);
        if (channel.value !== 'RGB') {
            const c = ctx(output), data = c.getImageData(0, 0, output.width, output.height);
            const index = {Red: 0, Green: 1, Blue: 2, Alpha: 3}[channel.value] ?? 0;
            for (let i = 0; i < data.data.length; i += 4) {const n = data.data[i + index]; data.data[i] = data.data[i + 1] = data.data[i + 2] = n; data.data[i + 3] = 255;}
            c.putImageData(data, 0, 0);
        }
        if (quickMask.value) {
            const overlay = invertSelection(documentState.selection, documentState.width, documentState.height);
            const c = ctx(overlay); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#ff0000'; c.fillRect(0, 0, overlay.width, overlay.height);
            const target = copyCanvas(output); const targetContext = ctx(target); targetContext.globalAlpha = 0.4; targetContext.drawImage(overlay, 0, 0); output = target;
        }
        return output;
    }
    function draw() {
        if (!current.value || !artCanvas.value) {return;}
        const d = doc(), target = artCanvas.value;
        target.width = d.width; target.height = d.height;
        ctx(target).drawImage(renderSource(), 0, 0);
        drawOverlay(); drawRulers();
        if (navigatorCanvas.value) {const target = navigatorCanvas.value; target.width = 230; target.height = 110; const c = ctx(target); const scale = Math.min(230 / d.width, 110 / d.height); c.drawImage(composite(d), (230 - d.width * scale) / 2, (110 - d.height * scale) / 2, d.width * scale, d.height * scale);}
    }
    function drawOverlay() {
        if (!current.value || !overlayCanvas.value) {return;}
        const d = doc(), target = overlayCanvas.value; target.width = d.width; target.height = d.height;
        const c = ctx(target), scale = navState.value?.scale || 1;
        c.lineWidth = 1 / scale;
        if (showGrid.value) {c.strokeStyle = 'rgba(100,100,100,.45)'; c.beginPath(); for (let x = 0; x < d.width; x += 50) {c.moveTo(x, 0); c.lineTo(x, d.height);} for (let y = 0; y < d.height; y += 50) {c.moveTo(0, y); c.lineTo(d.width, y);} c.stroke();}
        if (showGuides.value) {c.strokeStyle = '#00e4ed'; c.beginPath(); for (const guide of d.guides) {if (guide.axis === 'x') {c.moveTo(guide.position, 0); c.lineTo(guide.position, d.height);} else {c.moveTo(0, guide.position); c.lineTo(d.width, guide.position);}} c.stroke();}
        if (d.selection && !quickMask.value) {c.drawImage(selectionOutline(d.selection), 0, 0);}
        if (pendingPath.length) {c.strokeStyle = '#70b9ff'; c.beginPath(); c.moveTo(pendingPath[0].x, pendingPath[0].y); pendingPath.slice(1).forEach(point => c.lineTo(point.x, point.y)); c.stroke(); pendingPath.forEach(point => {c.fillStyle = '#ffffff'; c.fillRect(point.x - 2 / scale, point.y - 2 / scale, 4 / scale, 4 / scale);});}
        const layer = getLayer(d);
        if (tool.value === 'path-select' && layer?.vector) {
            c.save(); c.transform(...layer.matrix); c.strokeStyle = '#00baff'; c.beginPath(); layer.vector.points.forEach((point, index) => {if (!index) {c.moveTo(point.x, point.y);} else {c.lineTo(point.x, point.y);}}); c.stroke();
            layer.vector.points.forEach(point => {c.fillStyle = '#ffffff'; c.fillRect(point.x - 3 / scale, point.y - 3 / scale, 6 / scale, 6 / scale);}); c.restore();
        }
        if (transform.active && layer) {
            const bounds = selectionBounds(layerPixels(layer, d.width, d.height, false));
            if (bounds) {c.strokeStyle = '#dddddd'; c.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height); handles(bounds).forEach(point => {c.fillStyle = '#ffffff'; c.fillRect(point.x - 3 / scale, point.y - 3 / scale, 6 / scale, 6 / scale); c.strokeStyle = '#333333'; c.strokeRect(point.x - 3 / scale, point.y - 3 / scale, 6 / scale, 6 / scale);});}
        }
    }
    function drawRulers() {
        if (!current.value || !navigation || !viewport.value) {return;}
        const bounds = viewport.value.getBoundingClientRect();
        for (const [axis, target] of [['x', rulerX.value], ['y', rulerY.value]] as const) {
            if (!target) {continue;}
            target.width = axis === 'x' ? Math.round(bounds.width) : 18; target.height = axis === 'y' ? Math.round(bounds.height) : 18;
            const c = ctx(target); c.fillStyle = '#333333'; c.fillRect(0, 0, target.width, target.height); c.fillStyle = '#c6c6c6'; c.strokeStyle = '#8d8d8d'; c.font = '9px Arial';
            const spacing = 10 ** Math.ceil(Math.log10(45 / (navState.value?.scale || 1)));
            const limit = axis === 'x' ? doc().width : doc().height;
            for (let n = 0; n <= limit; n += spacing / 5) {
                const p = navigation.canvasToViewport(axis === 'x' ? n : 0, axis === 'y' ? n : 0); const v = axis === 'x' ? p.x : p.y;
                const major = Math.abs(n / spacing - Math.round(n / spacing)) < 0.001;
                c.beginPath(); if (axis === 'x') {c.moveTo(v, 18); c.lineTo(v, major ? 10 : 14); if (major) {c.fillText(String(Math.round(n)), v + 2, 9);}} else {c.moveTo(18, v); c.lineTo(major ? 10 : 14, v); if (major) {c.save(); c.translate(9, v + 2); c.rotate(-Math.PI / 2); c.fillText(String(Math.round(n)), 0, 0); c.restore();}} c.stroke();
            }
        }
    }
    async function attachNavigation() {
        navigation?.destroy(); navigation = null; navState.value = null;
        await nextTick();
        if (!current.value || !viewport.value) {return;}
        const d = doc();
        navigation = createImage(document.createElement('img'), {viewport: viewport.value, canvasWidth: d.width, canvasHeight: d.height,
            minZoom: 0.01, maxZoom: 32, panBounds: 'free', wheelZoom: false, dragPan: false, keyboardShortcuts: false, doubleClickZoom: false,
            onChange: state => {navState.value = state; drawRulers(); drawOverlay();}});
        navigation.setFitMode('contain'); navigation.setZoom(Math.min(1, navigation.getState().fitScale * 0.85));
        navState.value = navigation.getState(); draw(); updateThumbnails();
    }
    function switchDocument(id: string) {if (transform.active) {cancelTransform();} activeId.value = id; maskEditing.value = false; channel.value = 'RGB'; pendingPath = []; void attachNavigation();}
    function addDocument(d: EditorDocument) {documents.value = [...documents.value, d]; switchDocument(d.id); if (d.warnings.length) {status.value = d.warnings.join(' ');}}
    function openDialog(id: string, title: string, fields: FieldSpec[], defaults: Record<string, any>, onConfirm?: () => void | Promise<void>, message?: string) {
        Object.keys(values).forEach(key => delete values[key]); Object.assign(values, defaults); error.value = ''; dialogPreview.value = '';
        dialog.value = {id, title, fields, onConfirm, message};
    }
    function closeDialog(open = false) {if (!open && !busy.value) {dialog.value = null; dialogPreview.value = ''; error.value = '';}}
    async function confirmDialog() {
        if (!dialog.value || busy.value) {return;}
        try {
            for (const field of dialog.value.fields) {
                if ((field.type ?? 'number') === 'number') {
                    const value = Number(values[field.key]);
                    if (!Number.isFinite(value) || (field.min !== undefined && value < field.min) || (field.max !== undefined && value > field.max)) {throw new Error(`Enter a valid value for ${field.label}.`);}
                    values[field.key] = value;
                }
            }
            const confirm = dialog.value.onConfirm; busy.value = true; await confirm?.(); dialog.value = null; dialogPreview.value = ''; error.value = '';
        } catch (cause) {showError(cause);} finally {busy.value = false;}
    }
    function newDocumentDialog() {
        openDialog('new', 'New Project', [{key: 'name', label: 'Name', type: 'text'}, {key: 'width', label: 'Width', min: 1, max: 16384}, {key: 'height', label: 'Height', min: 1, max: 16384},
            {key: 'background', label: 'Background', type: 'select', options: [{label: 'White', value: '#ffffff'}, {label: 'Black', value: '#000000'}, {label: 'Transparent', value: 'transparent'}]}],
        {name: 'New Project', width: 1280, height: 720, background: '#ffffff'}, () => addDocument(createDocument(values.name, Number(values.width), Number(values.height), values.background)));
    }
    function usePreset(width: number, height: number) {values.width = width; values.height = height;}
    function chooseFile(place = false) {
        const input = document.createElement('input'); input.type = 'file'; input.accept = fileAccept; input.multiple = true;
        input.addEventListener('change', () => {if (input.files) {void openFiles([...input.files], place);}}, {once: true}); input.click();
    }
    async function openFiles(files: File[], place = false) {
        busy.value = true;
        try {
            for (const file of files) {
                if (/\.(ttf|otf|woff2?)$/i.test(file.name)) {const name = file.name.replace(/\.[^.]+$/, ''); const font = new FontFace(name, await file.arrayBuffer()); await font.load(); document.fonts.add(font); fonts.value.push(name); options.font = name; status.value = `Loaded font: ${name}`; continue;}
                const loaded = await importFile(file);
                if (place && current.value) {edit('Place Image', () => {const layer = createLayer(doc().width, doc().height, loaded.name); ctx(layer.surface).drawImage(composite(loaded), 0, 0); addLayer(doc(), layer);});}
                else {addDocument(loaded);}
            }
            error.value = '';
        } catch (cause) {showError(cause);} finally {busy.value = false;}
    }
    function closeDocument(id: string) {
        const target = documents.value.find(item => item.id === id);
        if (!target) {return;}
        const close = () => {documents.value = documents.value.filter(item => item.id !== id); if (id === activeId.value) {switchDocument(documents.value.at(-1)?.id || '');}};
        if (target.version !== target.savedVersion) {openDialog('close', 'Unsaved Changes', [], {}, close, `Close “${target.name}” without saving?`); dialog.value!.confirm = 'Discard Changes';}
        else {close();}
    }
    function saveProject() {const d = doc(); download(exportProject(d), `${d.name}.pea`, 'application/json'); d.savedVersion = d.version; stamp();}
    function savePsdDialog() {openDialog('save-psd', 'Save as PSD', [], {}, () => {download(exportPsd(doc()), `${doc().name}.psd`, 'image/vnd.adobe.photoshop'); status.value = 'PSD exported. Save a PEA file to retain all local editing data.';}, psdNotice);}
    function exportDialog(format: 'png' | 'jpeg' | 'webp') {
        const d = doc(); openDialog('export', 'Save for Web', [{key: 'format', label: 'Format', type: 'select', options: [{label: 'PNG', value: 'png'}, {label: 'JPG', value: 'jpeg'}, {label: 'WEBP', value: 'webp'}]},
            {key: 'width', label: 'Width', min: 1, max: 16384}, {key: 'height', label: 'Height', min: 1, max: 16384}, {key: 'quality', label: 'Quality (%)', min: 1, max: 100}],
        {format, width: d.width, height: d.height, quality: 90}, async () => {const output = await exportImage(d, values.format, Number(values.width), Number(values.height), Number(values.quality) / 100); download(output, `${d.name}.${values.format === 'jpeg' ? 'jpg' : values.format}`, output.type); status.value = `Exported ${(output.size / 1024).toFixed(1)} KB`;});
        const thumbnail = canvas(400, Math.max(1, Math.round(d.height / d.width * 400))); ctx(thumbnail).drawImage(composite(d), 0, 0, thumbnail.width, thumbnail.height); dialogPreview.value = thumbnail.toDataURL();
    }
    function applyFilter(id: string, parameters: Record<string, number> = {}) {edit(filterSpecs[id]?.title || id, () => {const layer = currentLayer(); replacePixels(doc(), layer, filterPixels(layerPixels(layer, doc().width, doc().height, false), id, parameters));}); lastFilter = {id, values: {...parameters}};}
    function filterDialog(id: string) {currentLayer(); const spec = filterSpecs[id]; openDialog(id, spec.title, spec.fields, spec.values, () => applyFilter(id, {...values})); updateFilterPreview();}
    function updateFilterPreview() {
        const id = dialog.value?.id;
        if (!id || !filterSpecs[id] || !current.value) {return;}
        try {const source = layerPixels(currentLayer(), doc().width, doc().height, false); const thumbnail = canvas(360, Math.max(1, Math.round(source.height / source.width * 360))); ctx(thumbnail).drawImage(source, 0, 0, thumbnail.width, thumbnail.height); dialogPreview.value = filterPixels(thumbnail, id, values).toDataURL();} catch {dialogPreview.value = '';}
    }
    function resizeDialog(resample: boolean) {
        const d = doc(); openDialog(resample ? 'image-size' : 'canvas-size', resample ? 'Image Size' : 'Canvas Size', [{key: 'width', label: 'Width (px)', min: 1, max: 16384}, {key: 'height', label: 'Height (px)', min: 1, max: 16384},
            ...(!resample ? [{key: 'center', label: 'Anchor at center', type: 'checkbox'}] : [])], {width: d.width, height: d.height, center: true}, () => {edit(resample ? 'Image Size' : 'Canvas Size', () => resize(d, Number(values.width), Number(values.height), resample, values.center ? (Number(values.width) - d.width) / 2 : 0, values.center ? (Number(values.height) - d.height) / 2 : 0)); void attachNavigation();});
    }
    function textDialog(point?: Point) {
        const layer = getLayer(doc()); const existing = layer?.kind === 'text' ? layer : null; const t = existing?.text;
        openDialog('text', 'Type', [{key: 'text', label: 'Text', type: 'textarea'}, {key: 'font', label: 'Font', type: 'select', options: fonts.value.map(font => ({label: font, value: font}))},
            {key: 'size', label: 'Size (px)', min: 1, max: 1000}, {key: 'color', label: 'Color', type: 'color'}, {key: 'bold', label: 'Bold', type: 'checkbox'}, {key: 'italic', label: 'Italic', type: 'checkbox'},
            {key: 'align', label: 'Alignment', type: 'select', options: ['left', 'center', 'right'].map(value => ({label: value, value}))}, {key: 'leading', label: 'Line height', min: 0.5, max: 4, step: 0.1}],
        {text: t?.text || '', font: t?.family || options.font, size: t?.size || options.fontSize, color: t?.color || colors.foreground, bold: t?.bold ?? options.bold, italic: t?.italic ?? options.italic, align: t?.align || options.align, leading: t?.leading || options.leading},
        () => edit('Type', () => {if (!String(values.text).trim()) {throw new Error('Enter some text.');} const target = existing || createLayer(doc().width, doc().height, String(values.text).slice(0, 30));
            target.kind = 'text'; target.text = {text: String(values.text), x: t?.x ?? point?.x ?? 40, y: t?.y ?? point?.y ?? 40, size: Number(values.size), family: values.font, color: values.color, bold: values.bold, italic: values.italic, align: values.align, leading: Number(values.leading)};
            if (!existing) {addLayer(doc(), target);} else if (existing.locked) {throw new Error('Unlock the text layer first.');}}));
    }
    function effectsDialog() {
        const layer = requireLayer(); const e = layer.effects;
        openDialog('effects', 'Layer Style', [{key: 'shadow', label: 'Drop Shadow', type: 'checkbox'}, {key: 'shadowColor', label: 'Shadow color', type: 'color'}, {key: 'shadowBlur', label: 'Size', min: 0, max: 200}, {key: 'shadowX', label: 'Distance X', min: -500, max: 500}, {key: 'shadowY', label: 'Distance Y', min: -500, max: 500},
            {key: 'stroke', label: 'Stroke (px)', min: 0, max: 100}, {key: 'strokeColor', label: 'Stroke color', type: 'color'}, {key: 'overlayEnabled', label: 'Color Overlay', type: 'checkbox'}, {key: 'overlay', label: 'Overlay color', type: 'color'}], {...e, overlayEnabled: !!e.overlay, overlay: e.overlay || '#ff0000'},
        () => edit('Layer Style', () => {layer.effects = {shadow: !!values.shadow, shadowColor: values.shadowColor, shadowBlur: Number(values.shadowBlur), shadowX: Number(values.shadowX), shadowY: Number(values.shadowY), stroke: Number(values.stroke), strokeColor: values.strokeColor, overlay: values.overlayEnabled ? values.overlay : ''};}));
    }
