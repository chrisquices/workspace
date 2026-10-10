<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { TooltipProvider } from 'workspace-packages/ui/tooltip';
import EditorDialog from './components/EditorDialog.vue';
import { useEditor } from './editor';
import Action from './components/Action.vue';
import EditorField from './components/EditorField.vue';
import Graphic from './components/Graphic.vue';
import MenuBar from './components/MenuBar';
const editor = reactive(useEditor());
const historyEntries = ref<HTMLElement | null>(null);
watch(() => [editor.current?.historyIndex, editor.current?.version, editor.panels.history, editor.sidebarCollapsed], () => {
    const list = historyEntries.value;
    const selected = list?.querySelector<HTMLElement>('[data-active="true"]');

    if (!list || !selected) {
        return;
    }

    const parent = list.getBoundingClientRect(), child = selected.getBoundingClientRect();

    if (child.bottom > parent.bottom) {
        list.scrollTop += child.bottom - parent.bottom;
    } else if (child.top < parent.top) {
        list.scrollTop -= parent.top - child.top;
    }
}, { flush: 'post' });
const colorSwatches = ['#000000', '#444444', '#888888', '#cccccc', '#ffffff', '#ff0000', '#ff7700', '#ffcc00', '#ffff00', '#88cc00', '#00bb55', '#00cccc', '#0099ff', '#2255ee', '#7733ee', '#cc22cc', '#ff88bb', '#663300'];
const blendOptions = editor.blendModes.map(function(mode) {
    return { label: mode.label, value: mode.value };
});
const fontOptions = computed(function() {
    return editor.fonts.map(function(font) {
        return { label: font, value: font };
    });
});
const shapePaths = computed(function() {
    return editor.rows.filter(function(entry) {
        return entry.layer.kind === 'shape';
    });
});
function toggleSidebar() {
    editor.sidebarCollapsed = !editor.sidebarCollapsed;
}
function toggleTools() {
    editor.toolsWide = !editor.toolsWide;
}
function switchTab(tab: string) {
    editor.activeTab = tab;
}
function prevent(event: Event) {
    event.preventDefault();
}
function preventDrop(event: DragEvent) {
    if (event.dataTransfer?.types.includes('application/x-photopea-layer')) {
        event.preventDefault();
    }
}
function hideCursor() {
    editor.cursor.visible = false;
}
function clearStatus() {
    editor.status = '';
}
</script>
<template>
    <TooltipProvider :delay-duration="450">
        <main :class="[
            'editor',
            editor.hidePanels ? 'panels-hidden' : '',
            editor.toolsWide ? 'wide-tools' : '',
        ]" :data-revision="editor.revision">
            <header class="topbar">
                <MenuBar :menus="editor.menus" :execute="editor.execute" :disabled="editor.isDisabled" :checked="editor.checked" />
                <span class="local-badge"><span class="local-dot" />Local</span>
            </header>
            <div class="options-bar">
                <Graphic :name="editor.activeTool.icon" />
                <template v-if="editor.transform.active">
                    <EditorField v-for="entry in [{key: 'x', label: 'X'}, {key: 'y', label: 'Y'}, {key: 'width', label: 'W %'}, {key: 'height', label: 'H %'}, {key: 'angle', label: '°'}, {key: 'skew', label: 'Skew'}]" :id="'transform-' + entry.key" :key="entry.key" :label="entry.label" :model-value="editor.transform[entry.key as keyof typeof editor.transform]" @update:model-value="editor.setTransform(entry.key, $event)" />
                    <Action label="Confirm transform (Enter)" icon="Check" @click="editor.applyTransform()" />
                    <Action label="Cancel transform (Escape)" icon="X" @click="editor.cancelTransform()" />
                </template>
                <template v-else-if="editor.cropPreview">
                    <span>{{ editor.cropPreview.width }} × {{ editor.cropPreview.height }} px</span>
                    <Action label="Confirm crop (Enter)" icon="Check" text="Crop" @click="editor.applyCrop()" />
                    <Action label="Cancel crop (Escape)" icon="X" text="Cancel" @click="editor.cancelCrop()" />
                </template>
                <template v-else-if="editor.tool === 'move'">
                    <EditorField id="auto-select" label="Auto-Select" type="checkbox" :model-value="editor.options.autoSelect" @update:model-value="editor.setOption('autoSelect', $event)" />
                    <span class="option-static">Layer</span>
                    <Action label="Free Transform (Alt+Ctrl+T)" text="Transform controls" :disabled="!editor.current" @click="editor.execute('transform')" />
                </template>
                <template v-else-if="editor.brushTools.includes(editor.tool)">
                    <EditorField id="brush-size" label="Size" :model-value="editor.options.size" :min="1" :max="500" @update:model-value="editor.setOption('size', $event)" />
                    <EditorField v-if="editor.tool !== 'pencil'" id="brush-hardness" label="Hardness" :model-value="editor.options.hardness" :min="0" :max="1" :step="0.05" @update:model-value="editor.setOption('hardness', $event)" />
                    <span class="option-static">Mode: Normal</span>
                    <EditorField id="brush-opacity" label="Opacity %" :model-value="editor.options.opacity" :min="0" :max="100" @update:model-value="editor.setOption('opacity', $event)" />
                    <EditorField v-if="editor.tool === 'liquify'" id="liquify-mode" label="Mode" type="select" :model-value="editor.options.liquifyMode" :options="[{label: 'Push', value: 'push'}, {label: 'Bloat', value: 'bloat'}, {label: 'Shrink', value: 'shrink'}, {label: 'Twirl', value: 'twirl'}]" @update:model-value="editor.setOption('liquifyMode', $event)" />
                    <span v-if="editor.maskEditing" class="mask-status">Editing raster mask</span>
                </template>
                <template v-else-if="editor.selectionTools.includes(editor.tool)">
                    <EditorField id="selection-mode" label="Mode" type="select" :model-value="editor.options.selectionMode" :options="[{label: 'New selection', value: 'replace'}, {label: 'Add', value: 'add'}, {label: 'Subtract', value: 'subtract'}, {label: 'Intersect', value: 'intersect'}]" @update:model-value="editor.setOption('selectionMode', $event)" />
                    <EditorField v-if="editor.tool === 'wand'" id="wand-tolerance" label="Tolerance" :model-value="editor.options.tolerance" :min="0" :max="255" @update:model-value="editor.setOption('tolerance', $event)" />
                    <EditorField v-if="editor.tool === 'wand'" id="wand-contiguous" label="Contiguous" type="checkbox" :model-value="editor.options.contiguous" @update:model-value="editor.setOption('contiguous', $event)" />
                    <Action label="Deselect (Ctrl+D)" text="Deselect" :disabled="!editor.current" @click="editor.execute('deselect')" />
                </template>
                <template v-else-if="editor.shapeTools.includes(editor.tool)">
                    <span class="option-static">Shape</span>
                    <EditorField id="shape-fill" label="Fill" type="checkbox" :model-value="editor.options.fillShape" @update:model-value="editor.setOption('fillShape', $event)" />
                    <EditorField id="shape-color" label="Color" type="color" :model-value="editor.colors.foreground" @update:model-value="editor.setColor('foreground', $event)" />
                    <EditorField id="shape-stroke" label="Stroke" type="color" :model-value="editor.colors.background" @update:model-value="editor.setColor('background', $event)" />
                    <EditorField id="stroke-width" label="px" :model-value="editor.options.strokeWidth" :min="0" :max="100" @update:model-value="editor.setOption('strokeWidth', $event)" />
                    <EditorField v-if="editor.tool === 'polygon'" id="polygon-sides" label="Sides" :model-value="editor.options.sides" :min="3" :max="20" @update:model-value="editor.setOption('sides', $event)" />
                    <Action v-if="editor.tool === 'pen'" label="Finish path (Enter)" icon="Check" @click="editor.finishPath()" />
                </template>
                <template v-else-if="editor.tool === 'text'">
                    <EditorField id="text-font" label="Font" type="select" :model-value="editor.activeLayer?.text?.family || editor.options.font" :options="fontOptions" @update:model-value="editor.setOption('font', $event)" />
                    <EditorField id="text-size" label="Size" :model-value="editor.activeLayer?.text?.size ?? editor.options.fontSize" :min="1" :max="1000" @update:model-value="editor.setOption('fontSize', $event)" />
                    <EditorField id="text-color" label="Color" type="color" :model-value="editor.activeLayer?.text?.color || editor.colors.foreground" @update:model-value="editor.setColor('foreground', $event)" />
                    <Action label="Edit selected text" text="Edit text…" :disabled="!editor.current" @click="editor.textDialog()" />
                </template>
                <template v-else-if="editor.tool === 'zoom' || editor.tool === 'hand' || editor.tool === 'rotate-view'">
                    <Action label="Zoom in" icon="ZoomIn" @click="editor.execute('zoom-in')" />
                    <Action label="Zoom out" icon="ZoomOut" @click="editor.execute('zoom-out')" />
                    <Action label="Pixel to pixel (Ctrl+1)" text="100%" @click="editor.execute('actual')" />
                    <Action label="Fit the Area (Ctrl+0)" text="Fit the Area" @click="editor.execute('fit')" />
                    <Action label="Reset View" text="Reset View" @click="editor.execute('reset-view')" />
                </template>
                <template v-else-if="editor.tool === 'gradient' || editor.tool === 'bucket'">
                    <EditorField id="fill-opacity" label="Opacity %" :model-value="editor.options.opacity" :min="0" :max="100" @update:model-value="editor.setOption('opacity', $event)" />
                    <EditorField v-if="editor.tool === 'bucket'" id="fill-tolerance" label="Tolerance" :model-value="editor.options.tolerance" :min="0" :max="255" @update:model-value="editor.setOption('tolerance', $event)" />
                    <span v-else class="gradient-preview" :style="{background: 'linear-gradient(90deg,' + editor.colors.foreground + ',' + editor.colors.background + ')'}" />
                </template>
                <span v-else class="option-static">{{ editor.activeTool.name }}</span>
            </div>
            <div class="workbench">
                <aside class="toolbox" :inert="editor.transform.active">
                    <Action label="Toggle one or two toolbar columns" :icon="editor.toolsWide ? 'ChevronsLeft' : 'ChevronsRight'" class="collapse-tools" @click="toggleTools()" />
                    <div class="tools-list">
                        <div v-for="(group, index) in editor.toolGroups" :key="index" class="tool-cell" @contextmenu.prevent="editor.openToolGroup(index)">
                            <Action :label="editor.groupTool(index).name + ' (' + editor.groupTool(index).key + ')'" :icon="editor.groupTool(index).icon" :active="editor.tool === editor.groupTool(index).id" @click="editor.selectGroupTool(index)" @hold="editor.openToolGroup(index)">
                                <span v-if="group.length > 1" class="tool-triangle" />
                            </Action>
                            <div v-if="editor.groupPopup === index && group.length > 1" class="tool-flyout">
                                <Action v-for="entry in group" :key="entry.id" :label="entry.name" :text="entry.name" :icon="entry.icon" @click="editor.selectTool(entry.id)" />
                            </div>
                        </div>
                    </div>
                    <div class="toolbar-colors">
                        <Action label="Default colors (D)" text="D" class="default-colors" @click="editor.resetColors()" />
                        <Action label="Swap colors (X)" text="↔" class="swap-colors" @click="editor.swapColors()" />
                        <EditorField id="toolbar-background" label="Background color" type="color" :model-value="editor.colors.background" class="background-color" @update:model-value="editor.setColor('background', $event)" />
                        <EditorField id="toolbar-foreground" label="Foreground color" type="color" :model-value="editor.colors.foreground" class="foreground-color" @update:model-value="editor.setColor('foreground', $event)" />
                    </div>
                    <Action label="Quick Mask (Q)" icon="Square" :active="editor.quickMask" :disabled="!editor.current" @click="editor.execute('quick-mask')" />
                    <Action label="Full Screen (F)" icon="Maximize" @click="editor.execute('fullscreen')" />
                </aside>
                <section class="document-area">
                    <div class="document-tabs">
                        <div v-for="document in editor.documents" :key="document.id" :class="[
                            'document-tab',
                            document.id === editor.activeId ? 'selected' : '',
                        ]">
                            <Action :label="document.name" :text="document.name + (document.version !== document.savedVersion ? ' *' : '') + (document.id === editor.activeId ? ' @ ' + (editor.navState?.zoomPercent || 100).toFixed(1) + '% (RGB/8)' : '')" @click="editor.switchDocument(document.id)" />
                            <Action :label="'Close ' + document.name" icon="X" @click="editor.closeDocument(document.id)" />
                        </div>
                    </div>
                    <div :ref="function (element) { editor.viewport = element as HTMLElement; }" tabindex="0" role="application" :class="[
                        'viewport',
                        editor.tool === 'hand' ? 'hand-cursor' : '',
                        editor.tool === 'move' ? 'move-cursor' : '',
                    ]" @pointerdown="editor.pointerDown" @pointermove="editor.pointerMove" @pointerup="editor.pointerUp" @pointercancel="editor.cancelGesture" @pointerleave="hideCursor" @dblclick="editor.finishPath" @wheel="editor.wheel" @contextmenu="prevent">
                        <template v-if="editor.current">
                            <div class="artboard" :style="editor.stageStyle">
                                <canvas :ref="function (element) { editor.artCanvas = element as HTMLCanvasElement; }" class="image-canvas" />
                                <canvas :ref="function (element) { editor.overlayCanvas = element as HTMLCanvasElement; }" class="overlay-canvas" />
                            </div>
                            <template v-if="editor.showRulers">
                                <canvas :ref="function (element) { editor.rulerX = element as HTMLCanvasElement; }" class="ruler ruler-horizontal" @pointerdown="editor.rulerDown($event, 'y')" />
                                <canvas :ref="function (element) { editor.rulerY = element as HTMLCanvasElement; }" class="ruler ruler-vertical" @pointerdown="editor.rulerDown($event, 'x')" />
                                <span class="ruler-origin" />
                            </template>
                        </template>
                        <div v-if="editor.current && editor.cursor.visible && editor.brushTools.includes(editor.tool)" class="brush-cursor" :style="{left: editor.cursor.x + 'px', top: editor.cursor.y + 'px', width: editor.options.size * (editor.navState?.scale || 1) + 'px', height: editor.options.size * (editor.navState?.scale || 1) + 'px'}" />
                        <div v-if="!editor.current" class="welcome" @pointerdown.stop="prevent">
                            <div class="welcome-mark"><Graphic name="PenTool" /></div>
                            <h1>Photopea <span>Local</span></h1>
                            <div class="welcome-actions">
                                <Action label="New Project" text="New Project" icon="FilePlus" @click="editor.newDocumentDialog()" />
                                <Action label="Open From Computer" text="Open From Computer" icon="Folder" @click="editor.chooseFile()" />
                            </div>
                            <p>Drop files here</p>
                            <div class="file-badges"><span>PSD</span><span>PNG</span><span>JPG</span><span>WEBP</span><span>SVG</span><span>PEA</span></div>
                            <p class="welcome-note">All editing happens on your device.</p>
                            <Action label="Read supported features and limitations" text="Local feature support" @click="editor.execute('limitations')" />
                        </div>
                    </div>
                    <footer class="statusbar">
                        <EditorField v-if="editor.current" id="zoom-percent" label="Zoom %" :model-value="Math.round(editor.navState?.zoomPercent || 100)" :min="1" :max="3200" @update:model-value="editor.setZoom($event)" />
                        <span v-if="editor.current">{{ editor.current.width }} × {{ editor.current.height }} px · RGB / 8</span>
                        <span class="status-message">{{ editor.transform.active ? 'Confirm (Enter) or cancel (Escape) the transform to continue editing.' : editor.busy ? 'Processing…' : editor.status }}</span>
                        <Action v-if="editor.status" label="Dismiss status" icon="X" @click="clearStatus()" />
                    </footer>
                </section>
                <aside class="panel-rail" :inert="editor.transform.active">
                    <Action label="History" icon="History" :active="editor.panels.history" @click="editor.execute('panel-history')" />
                    <Action label="Color" icon="Palette" :active="editor.panels.color" @click="editor.execute('panel-color')" />
                    <Action label="Navigator" icon="Navigation" :active="editor.panels.navigator" @click="editor.execute('panel-navigator')" />
                    <Action label="Layer Style" icon="SlidersHorizontal" :disabled="!editor.activeLayer" @click="editor.execute('effects')" />
                </aside>
                <aside :class="[
                    'sidebar',
                    editor.sidebarCollapsed ? 'collapsed' : '',
                ]" :inert="editor.transform.active">
                    <Action label="Collapse panels" :icon="editor.sidebarCollapsed ? 'ChevronsLeft' : 'ChevronsRight'" class="collapse-panels" @click="toggleSidebar()" />
                    <template v-if="!editor.sidebarCollapsed">
                        <section v-if="editor.panels.history" class="panel history-panel">
                            <div class="panel-tabs"><span class="selected">History</span></div>
                            <div ref="historyEntries" class="history-entries">
                                <Action v-for="(entry, index) in editor.current?.history || []" :key="index" :label="entry.label" :text="entry.label" :icon="index === 0 ? 'Image' : 'Brush'" :active="index === editor.current?.historyIndex" :class="[index > (editor.current?.historyIndex || 0) ? 'history-future' : '']" @click="editor.historyTo(index)" />
                            </div>
                            <div class="panel-bottom"><Action label="Step Backward" icon="Undo" :disabled="editor.isDisabled('undo')" @click="editor.execute('undo')" /><Action label="Step Forward" icon="Redo" :disabled="editor.isDisabled('redo')" @click="editor.execute('redo')" /></div>
                        </section>
                        <section v-if="editor.panels.color" class="panel color-panel">
                            <div class="panel-tabs"><span class="selected">Color</span></div>
                            <div class="color-controls"><EditorField id="panel-foreground" label="Foreground" type="color" :model-value="editor.colors.foreground" @update:model-value="editor.setColor('foreground', $event)" /><EditorField id="color-hex" label="#" type="text" :model-value="editor.colors.foreground" @update:model-value="editor.setColor('foreground', $event)" /></div>
                            <div class="swatches"><Action v-for="color in colorSwatches" :key="color" :label="color" :style="{backgroundColor: color}" @click="editor.setColor('foreground', color)" /></div>
                        </section>
                        <section v-if="editor.panels.navigator" class="panel navigator-panel">
                            <div class="panel-tabs"><span class="selected">Navigator</span></div>
                            <canvas :ref="function (element) { editor.navigatorCanvas = element as HTMLCanvasElement; }" @pointerdown="editor.navigateAt" />
                        </section>
                        <section v-if="editor.panels.layers" class="panel layers-panel">
                            <div class="panel-tabs">
                                <Action v-for="tab in ['layers', 'channels', 'paths']" :key="tab" :label="tab" :text="tab.charAt(0).toUpperCase() + tab.slice(1)" :active="editor.activeTab === tab" @click="switchTab(tab)" />
                            </div>
                            <template v-if="editor.activeTab === 'layers'">
                                <div class="layer-options">
                                    <EditorField id="layer-blend" label="Blend" type="select" :model-value="editor.activeLayer?.blend || 'source-over'" :options="blendOptions" @update:model-value="editor.setBlend($event)" />
                                    <EditorField id="layer-opacity" label="Opacity %" :model-value="Math.round((editor.activeLayer?.opacity ?? 1) * 100)" :min="0" :max="100" @update:model-value="editor.setOpacity($event)" />
                                </div>
                                <div class="lock-row"><span>Lock:</span><Action label="Lock / unlock layer" :icon="editor.activeLayer?.locked ? 'Lock' : 'Unlock'" :active="editor.activeLayer?.locked" :disabled="!editor.activeLayer" @click="editor.toggleLock()" /><span v-if="editor.maskEditing">Raster mask</span></div>
                                <div class="layer-entries" @dragover="preventDrop">
                                    <div v-for="entry in editor.rows" :key="entry.layer.id" :class="[
                                        'layer-row',
                                        editor.current?.activeId === entry.layer.id ? 'selected' : '',
                                    ]" draggable="true" @dragstart="editor.dragLayer($event, entry.layer.id)" @drop.stop="editor.dropLayer($event, entry.layer.id)" @dblclick="editor.execute('effects')">
                                        <Action :label="'Toggle ' + entry.layer.name + ' visibility'" :icon="entry.layer.visible ? 'Eye' : 'EyeOff'" class="visibility-button" @click="editor.toggleVisible(entry.layer.id)" />
                                        <span :style="{width: entry.depth * 12 + 'px'}" />
                                        <Action v-if="entry.layer.kind === 'group'" label="Expand / collapse group" :icon="entry.layer.expanded ? 'ChevronDown' : 'ChevronRight'" class="group-arrow" @click="editor.toggleGroup(entry.layer.id)" />
                                        <Action :label="'Select ' + entry.layer.name" :active="editor.current?.activeId === entry.layer.id && !editor.maskEditing" class="layer-thumbnail" @click="editor.selectLayer(entry.layer.id)">
                                            <Graphic v-if="entry.layer.kind === 'group'" name="Folder" />
                                            <Graphic v-else-if="entry.layer.kind === 'text'" name="Type" />
                                            <img v-else :src="editor.thumbnails[entry.layer.id]" alt="" />
                                        </Action>
                                        <Action v-if="entry.layer.mask" :label="'Edit mask of ' + entry.layer.name" icon="Square" :active="editor.current?.activeId === entry.layer.id && editor.maskEditing" class="mask-thumbnail" @click="editor.selectLayer(entry.layer.id, true)" />
                                        <Action :label="'Select ' + entry.layer.name" :text="entry.layer.name" class="layer-name" @click="editor.selectLayer(entry.layer.id)" />
                                        <Graphic v-if="entry.layer.locked" name="Lock" />
                                        <span v-if="entry.layer.clipping" class="clipping-mark">↳</span>
                                        <Action v-if="entry.layer.effects.shadow || entry.layer.effects.stroke || entry.layer.effects.overlay" label="Layer effects" text="fx" class="fx-button" @click="editor.execute('effects')" />
                                    </div>
                                </div>
                                <div class="panel-bottom layer-actions">
                                    <Action label="Clipping Mask" icon="Link" :disabled="!editor.activeLayer" @click="editor.execute('clipping')" />
                                    <Action label="Layer Style" text="fx" :disabled="!editor.activeLayer" @click="editor.execute('effects')" />
                                    <Action label="Add Raster Mask" icon="Square" :disabled="!editor.activeLayer || !!editor.activeLayer.mask || editor.activeLayer.locked" @click="editor.execute(editor.current?.selection ? 'mask-selection' : 'mask-reveal')" />
                                    <Action label="New Group" icon="Folder" :disabled="!editor.current" @click="editor.execute('new-group')" />
                                    <Action label="New Layer" icon="FilePlus" :disabled="!editor.current" @click="editor.execute('new-layer')" />
                                    <Action label="Delete Layer" icon="Trash2" :disabled="!editor.activeLayer" @click="editor.execute('delete-layer')" />
                                </div>
                            </template>
                            <div v-else-if="editor.activeTab === 'channels'" class="channel-list">
                                <Action v-for="channel in ['RGB', 'Red', 'Green', 'Blue', 'Alpha']" :key="channel" :label="channel + ' channel'" :text="channel" icon="Eye" :active="editor.channel === channel" :disabled="!editor.current" @click="editor.selectChannel(channel)" />
                            </div>
                            <template v-else>
                                <div class="path-list"><div v-for="entry in shapePaths" :key="entry.layer.id"><Action :label="entry.layer.name" :text="entry.layer.name" icon="PenTool" @click="editor.selectLayer(entry.layer.id)" /><Action label="Load path as selection" icon="Scan" @click="editor.pathToSelection(entry.layer.id)" /></div></div>
                                <div class="panel-bottom"><Action label="New path" icon="PenTool" @click="editor.selectTool('pen')" /><Action label="Duplicate path" icon="Copy" :disabled="editor.activeLayer?.kind !== 'shape'" @click="editor.duplicatePath()" /></div>
                            </template>
                        </section>
                    </template>
                </aside>
            </div>
            <div v-if="editor.error && !editor.dialog" class="error-banner"><span>{{ editor.error }}</span><Action label="Dismiss error" icon="X" @click="editor.dismissError()" /></div>
        </main>
        <EditorDialog :editor="editor" />
    </TooltipProvider>

</template>
