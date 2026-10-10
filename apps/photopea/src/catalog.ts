export interface Command {
    id: string;
    label: string;
    shortcut?: string;
    children?: Command[];
    divider?: boolean;
    noDocument?: boolean;
}
const item = (id: string, label: string, shortcut = '', noDocument = false): Command => ({ id, label, shortcut, noDocument });
const sub = (label: string, children: Command[]): Command => ({ id: label, label, children });
const divider: Command = { id: '', label: '', divider: true };
export const menus = [
    {
        label: 'File', items: [item('new', 'New…', 'Alt+Ctrl+N', true), item('open', 'Open…', 'Ctrl+O', true), item('place', 'Open & Place…'), divider,
        item('save', 'Save', 'Ctrl+S'), item('save-psd', 'Save as PSD…'), item('save-project', 'Save as PEA…'),
        sub('Export As', [item('export-png', 'PNG'), item('export-jpeg', 'JPG'), item('export-webp', 'WEBP')]), divider, item('close', 'Close', 'Alt+Ctrl+W')]
    },
    {
        label: 'Edit', items: [item('undo-toggle', 'Undo / Redo', 'Ctrl+Z'), item('redo', 'Step Forward', 'Shift+Ctrl+Z'), item('undo', 'Step Backward', 'Alt+Ctrl+Z'), divider,
        item('cut', 'Cut', 'Ctrl+X'), item('copy', 'Copy', 'Ctrl+C'), item('copy-merged', 'Copy Merged', 'Shift+Ctrl+C'), item('paste', 'Paste', 'Ctrl+V'), item('clear', 'Clear', 'Delete'), divider,
        item('fill', 'Fill…', 'Shift+F5'), item('stroke', 'Stroke…'), divider, item('transform', 'Free Transform', 'Alt+Ctrl+T'),
        sub('Transform', [item('rotate90', 'Rotate 90° CW'), item('rotate-90', 'Rotate 90° CCW'), item('rotate180', 'Rotate 180°'), item('flip-x', 'Flip Horizontally'), item('flip-y', 'Flip Vertically')])]
    },
    {
        label: 'Image', items: [sub('Adjustments', [item('brightness', 'Brightness / Contrast…'), item('levels', 'Levels…', 'Ctrl+L'), item('curves', 'Curves…', 'Ctrl+M'), item('exposure', 'Exposure…'), divider,
        item('hue-saturation', 'Hue / Saturation…', 'Ctrl+U'), item('color-balance', 'Color Balance…', 'Ctrl+B'), item('desaturate', 'Desaturate', 'Shift+Ctrl+U'), item('invert', 'Invert', 'Ctrl+I'), item('posterize', 'Posterize…'), item('threshold', 'Threshold…')]), divider,
        item('image-size', 'Image Size…', 'Alt+Ctrl+I'), item('canvas-size', 'Canvas Size…', 'Alt+Ctrl+C'), item('crop-selection', 'Crop'),
        sub('Image Rotation', [item('image-rotate90', '90° CW'), item('image-rotate-90', '90° CCW'), item('image-rotate180', '180°'), item('image-flip-x', 'Flip Horizontally'), item('image-flip-y', 'Flip Vertically')])]
    },
    {
        label: 'Layer', items: [sub('New', [item('new-layer', 'Layer…', 'Shift+Ctrl+N'), item('new-group', 'Group'), item('layer-copy', 'Layer via Copy', 'Ctrl+J')]), item('duplicate', 'Duplicate Layer'), item('delete-layer', 'Delete'), divider,
        item('rename-layer', 'Rename Layer…'), item('rasterize', 'Rasterize'), item('effects', 'Layer Style…'), item('clear-effects', 'Clear Layer Style'), divider,
        sub('Raster Mask', [item('mask-reveal', 'Reveal All'), item('mask-hide', 'Hide All'), item('mask-selection', 'Reveal Selection'), item('mask-toggle', 'Enable / Disable'), item('mask-apply', 'Apply'), item('mask-delete', 'Delete')]),
        item('clipping', 'Create / Release Clipping Mask', 'Alt+Ctrl+G'), item('group-layer', 'Group Layer', 'Ctrl+G'), item('ungroup', 'Ungroup'), divider,
        item('merge-down', 'Merge Down', 'Ctrl+E'), item('merge-visible', 'Merge Visible', 'Shift+Ctrl+E'), item('flatten', 'Flatten Image')]
    },
    {
        label: 'Select', items: [item('select-all', 'All', 'Ctrl+A'), item('deselect', 'Deselect', 'Ctrl+D'), item('reselect', 'Reselect', 'Shift+Ctrl+D'), item('inverse', 'Inverse', 'Shift+Ctrl+I'), divider,
        sub('Modify', [item('feather', 'Feather…'), item('expand-selection', 'Expand…'), item('contract-selection', 'Contract…'), item('border-selection', 'Border…')]), item('select-transparency', 'Select Layer Transparency'), item('quick-mask', 'Quick Mask Mode', 'Q')]
    },
    {
        label: 'Filter', items: [item('last-filter', 'Last Filter', 'Alt+Ctrl+F'), divider, item('liquify', 'Liquify…'),
        sub('Blur', [item('gaussian-blur', 'Gaussian Blur…')]), sub('Sharpen', [item('sharpen', 'Sharpen')]),
        sub('Pixelate', [item('pixelate', 'Mosaic…')]), sub('Stylize', [item('emboss', 'Emboss'), item('edges', 'Find Edges')])]
    },
    {
        label: 'View', items: [item('zoom-in', 'Zoom In', 'Ctrl++'), item('zoom-out', 'Zoom Out', 'Ctrl+−'), item('fit', 'Fit the Area', 'Ctrl+0'), item('actual', 'Pixel to Pixel', 'Ctrl+1'), divider,
        item('rulers', 'Rulers', 'Ctrl+R'), item('guides', 'Guides', 'Ctrl+;'), item('grid', 'Grid', "Ctrl+'"), item('snap', 'Snap', 'Shift+Ctrl+;'), item('new-guide', 'New Guide…'), item('clear-guides', 'Clear Guides'), item('reset-view', 'Reset View'), item('fullscreen', 'Full Screen', 'F', true)]
    },
    { label: 'Window', items: [item('panel-history', 'History', '', true), item('panel-color', 'Color', '', true), item('panel-navigator', 'Navigator', '', true), item('panel-layers', 'Layers', '', true), item('panel-channels', 'Channels', '', true), item('panel-paths', 'Paths', '', true), item('reset-workspace', 'Reset Workspace', '', true)] },
    { label: 'More', items: [item('shortcuts', 'Keyboard Shortcuts…', '', true), item('limitations', 'Local Feature Support…', '', true)] },
];
export interface Tool {
    id: string;
    name: string;
    key: string;
    icon: string;
}
const tool = (id: string, name: string, key: string, icon: string): Tool => ({ id, name, key, icon });
export const toolGroups: Tool[][] = [
    [tool('move', 'Move Tool', 'V', 'Move')],
    [tool('marquee', 'Rectangle Select', 'M', 'Scan'), tool('ellipse-select', 'Ellipse Select', 'M', 'CircleDashed')],
    [tool('lasso', 'Lasso Select', 'L', 'Lasso'), tool('polygon-select', 'Polygonal Lasso Select', 'L', 'Pentagon')],
    [tool('wand', 'Magic Wand', 'W', 'Wand')],
    [tool('crop', 'Crop Tool', 'C', 'Crop')],
    [tool('eyedropper', 'Eyedropper', 'I', 'Pipette')],
    [tool('heal', 'Healing Brush', 'J', 'Bandage')],
    [tool('brush', 'Brush Tool', 'B', 'Brush'), tool('pencil', 'Pencil Tool', 'B', 'Pencil')],
    [tool('clone', 'Clone Stamp', 'S', 'Stamp')],
    [tool('eraser', 'Eraser Tool', 'E', 'Eraser')],
    [tool('gradient', 'Gradient Tool', 'G', 'Blend'), tool('bucket', 'Paint Bucket Tool', 'G', 'PaintBucket')],
    [tool('blur', 'Blur Tool', 'R', 'Droplet'), tool('sharpen', 'Sharpen Tool', 'R', 'Triangle'), tool('smudge', 'Smudge Tool', 'R', 'Hand')],
    [tool('dodge', 'Dodge Tool', 'O', 'Circle'), tool('burn', 'Burn Tool', 'O', 'Flame'), tool('sponge', 'Sponge Tool', 'O', 'Eclipse')],
    [tool('pen', 'Pen Tool', 'P', 'PenTool')],
    [tool('text', 'Type Tool', 'T', 'Type')],
    [tool('path-select', 'Direct Select', 'A', 'MousePointer2')],
    [tool('rectangle', 'Rectangle', 'U', 'RectangleHorizontal'), tool('ellipse', 'Ellipse', 'U', 'Circle'), tool('line', 'Line', 'U', 'Minus'), tool('polygon', 'Polygon', 'U', 'Pentagon')],
    [tool('hand', 'Hand Tool', 'H', 'Hand'), tool('rotate-view', 'Rotate View', 'H', 'RotateCw')],
    [tool('zoom', 'Zoom Tool', 'Z', 'ZoomIn')],
];
export const brushTools = ['brush', 'pencil', 'eraser', 'clone', 'heal', 'blur', 'sharpen', 'smudge', 'dodge', 'burn', 'sponge', 'liquify'];
export const shapeTools = ['rectangle', 'ellipse', 'line', 'polygon', 'pen'];
export const selectionTools = ['marquee', 'ellipse-select', 'lasso', 'polygon-select', 'wand'];
export type FieldSpec = {
    key: string;
    label: string;
    type?: string;
    min?: number;
    max?: number;
    step?: number;
    options?: {
        label: string;
        value: string;
    }[];
};
export const filterSpecs: Record<string, {
    title: string;
    values: Record<string, number>;
    fields: FieldSpec[];
}> = {
    brightness: { title: 'Brightness / Contrast', values: { brightness: 0, contrast: 0 }, fields: [{ key: 'brightness', label: 'Brightness', min: -100, max: 100 }, { key: 'contrast', label: 'Contrast', min: -100, max: 100 }] },
    levels: { title: 'Levels', values: { black: 0, gamma: 1, white: 255 }, fields: [{ key: 'black', label: 'Input black', min: 0, max: 254 }, { key: 'gamma', label: 'Gamma', min: 0.1, max: 10, step: 0.1 }, { key: 'white', label: 'Input white', min: 1, max: 255 }] },
    curves: { title: 'Curves', values: { mid: 128 }, fields: [{ key: 'mid', label: 'Midtone output', min: 0, max: 255 }] },
    exposure: { title: 'Exposure', values: { exposure: 0 }, fields: [{ key: 'exposure', label: 'Exposure (EV)', min: -8, max: 8, step: 0.1 }] },
    'hue-saturation': { title: 'Hue / Saturation', values: { hue: 0, saturation: 0, lightness: 0 }, fields: [{ key: 'hue', label: 'Hue', min: -180, max: 180 }, { key: 'saturation', label: 'Saturation', min: -100, max: 100 }, { key: 'lightness', label: 'Lightness', min: -100, max: 100 }] },
    'color-balance': { title: 'Color Balance', values: { red: 0, green: 0, blue: 0 }, fields: [{ key: 'red', label: 'Cyan — Red', min: -100, max: 100 }, { key: 'green', label: 'Magenta — Green', min: -100, max: 100 }, { key: 'blue', label: 'Yellow — Blue', min: -100, max: 100 }] },
    threshold: { title: 'Threshold', values: { threshold: 128 }, fields: [{ key: 'threshold', label: 'Threshold level', min: 0, max: 255 }] },
    posterize: { title: 'Posterize', values: { levels: 4 }, fields: [{ key: 'levels', label: 'Levels', min: 2, max: 256 }] },
    'gaussian-blur': { title: 'Gaussian Blur', values: { radius: 3 }, fields: [{ key: 'radius', label: 'Radius (px)', min: 0.1, max: 100, step: 0.1 }] },
    pixelate: { title: 'Mosaic', values: { size: 10 }, fields: [{ key: 'size', label: 'Cell size (px)', min: 1, max: 256 }] },
};
export const limitations = [
    'This is a local editor inspired by Photopea, not a full-parity replica. Core workflows have been exercised in a browser; control layout, dialogs, shortcuts and rendering still differ from Photopea.',
    'Liquify provides Push, Bloat, Shrink and Twirl directly on the canvas. Photopea’s separate Liquify preview workspace, reconstruction, smoothing and Push Left tools are not implemented.',
    'The pen tool creates editable straight-segment paths. Bézier handles, boolean vector operations and full typography shaping controls are not implemented.',
    'Free Transform provides translation, scale, rotation and skew. Perspective and mesh warp controls are not included. Free Transform operates on the whole layer; use Layer via Copy to transform a selection independently.',
    'RGB, 8-bit documents only. No CMYK, Lab, ICC conversion, RAW processing, PSB, artboards, smart objects, animation, video, actions or scripts.',
    'Adjustments modify raster pixels. Curves has a midtone control rather than arbitrary control points. Healing, blur, stroke and compositing may differ from Photopea.',
    'Only the listed filters and three layer effects (drop shadow, stroke, color overlay) are implemented. Photoshop-only blend modes and pass-through groups are not reproduced.',
    'PSD text, vectors, transforms and effects are rasterized on export; transformed or styled groups are merged. Imported smart objects, adjustments and text use stored pixel previews; imported layer effects are not reconstructed. Use PEA for editable local text and shapes.',
    'PNG, JPG and WebP export; browser-supported raster formats, self-contained SVG and 8-bit RGB PSD import. SVG and animated GIF import as a raster image / single frame.',
    'Maximum 16 megapixels, 128 layers, 128 MB input. History retains up to 40 entries and trims older states near 256 MB. Documents are held in memory until saved; no automatic recovery.',
    'Font imports and document data stay in memory. Save files before reloading. Custom fonts must be reimported on a new session.',
    'Ads, accounts, cloud services, sharing, AI, templates fetched from the web and server-backed operations are absent.',
];
