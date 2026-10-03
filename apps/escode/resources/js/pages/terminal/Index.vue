<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { LayoutGrid, Maximize2, Minimize2, Plus } from '@lucide/vue';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuTrigger,
} from 'workspace-packages/ui/context-menu';
import {
    ResizableHandle,
    ResizablePanel,
    ResizablePanelGroup,
} from 'workspace-packages/ui/resizable';
import { computed, h, nextTick } from 'vue';
import type { ComponentPublicInstance, VNode } from 'vue';
import ActionPicker from '@/components/ActionPicker.vue';
import type { ActionPickerAction } from '@/components/ActionPicker.vue';
import { useTerminalWorkspace } from '@/composables/useTerminalWorkspace';
import { closeTerminal } from '@/services/terminal';
import TerminalWindowView from './partials/TerminalWindow.vue';

type PanelInstance = {
    resize: (size: number) => void;
};

const {
    rows,
    focusedWindowId,
    closingWindowId,
    maxWindows,
    createWindow,
    createRow,
} = useTerminalWorkspace();
const rowPanels = new Map<number, PanelInstance>();
const windowPanels = new Map<number, PanelInstance>();
const windows = computed(() => rows.value.flatMap((row) => row.windows));
const windowCount = computed(() => windows.value.length);
const previewWindows = computed(() =>
    windows.value.filter((window) => window.id !== focusedWindowId.value),
);

// region --- Action Picker --------------------------------------------------------------------------------------------------------------------------
const actionPickerData = computed(() => {
    const data: ActionPickerAction[] = [];

    // New Window
    if (windowCount.value <= 4) {
        data.push({
            id: 'new-window',
            icon: Plus,
            name: 'New Window',
            callback: newWindow,
        });
    }

    // Rearrange Windows
    data.push({
        id: 'rearrange-windows',
        icon: LayoutGrid,
        name: 'Rearrange Windows',
        callback: rearrangeWindows,
    });

    // Enter Focus Mode
    if (focusedWindowId.value === null) {
        data.push({
            id: 'enter-focus-mode',
            icon: Maximize2,
            name: 'Enter Focus Mode',
            callback: enterFocusMode,
        });
    }

    // Exit Focus Mode
    if (focusedWindowId.value !== null) {
        data.push({
            id: 'exit-focus-mode',
            icon: Minimize2,
            name: 'Exit Focus Mode',
            callback: exitFocusMode,
        });
    }

    return data;
});

// endregion

// region --- Window Layout --------------------------------------------------------------------------------------------------------------------------
function windowTarget(windowId: number): string {
    if (focusedWindowId.value === null) {
        return `#grid-${windowId}`;
    }

    return focusedWindowId.value === windowId
        ? '#focused'
        : `#unfocused-${windowId}`;
}

function setPanelRef(
    panels: Map<number, PanelInstance>,
    id: number,
    panel: Element | ComponentPublicInstance | null,
): void {
    if (panel) {
        panels.set(id, panel as unknown as PanelInstance);
    } else {
        panels.delete(id);
    }
}

// Render keyed panels with handles between them for any number of rows or windows.
function TerminalPanels(): VNode {
    return h(
        ResizablePanelGroup,
        { direction: 'vertical', class: 'min-h-0 min-w-0' },
        {
            default: () =>
                rows.value.flatMap((row, rowIndex) => {
                    const panel = h(
                        ResizablePanel,
                        {
                            key: `row-${row.id}`,
                            ref: (
                                instance:
                                    | Element
                                    | ComponentPublicInstance
                                    | null,
                            ) => setPanelRef(rowPanels, row.id, instance),
                            order: row.id,
                            defaultSize: 100 / rows.value.length,
                            minSize: 20,
                        },
                        {
                            default: () =>
                                h(
                                    ResizablePanelGroup,
                                    { direction: 'horizontal' },
                                    {
                                        default: () =>
                                            row.windows.flatMap(
                                                (
                                                    terminalWindow,
                                                    windowIndex,
                                                ) => {
                                                    const windowPanel = h(
                                                        ResizablePanel,
                                                        {
                                                            key: `window-${terminalWindow.id}`,
                                                            ref: (
                                                                instance:
                                                                    | Element
                                                                    | ComponentPublicInstance
                                                                    | null,
                                                            ) =>
                                                                setPanelRef(
                                                                    windowPanels,
                                                                    terminalWindow.id,
                                                                    instance,
                                                                ),
                                                            order: terminalWindow.id,
                                                            defaultSize:
                                                                100 /
                                                                row.windows
                                                                    .length,
                                                            minSize: 20,
                                                        },
                                                        {
                                                            default: () =>
                                                                h('div', {
                                                                    id: `grid-${terminalWindow.id}`,
                                                                    class: 'h-full min-h-0 min-w-0',
                                                                }),
                                                        },
                                                    );

                                                    return windowIndex === 0
                                                        ? [windowPanel]
                                                        : [
                                                            h(
                                                                ResizableHandle,
                                                                {
                                                                    key: `window-handle-${terminalWindow.id}`,
                                                                    withHandle: true,
                                                                    class: 'w-4 shrink-0 bg-transparent',
                                                                },
                                                            ),
                                                            windowPanel,
                                                        ];
                                                },
                                            ),
                                    },
                                ),
                        },
                    );

                    return rowIndex === 0
                        ? [panel]
                        : [
                            h(ResizableHandle, {
                                key: `row-handle-${row.id}`,
                                withHandle: true,
                                class: 'shrink-0 bg-transparent data-[orientation=vertical]:h-2',
                            }),
                            panel,
                        ];
                }),
        },
    );
}

// endregion

// region --- Terminal Windows -----------------------------------------------------------------------------------------------------------------------
async function newWindow(preferredWindowId?: number): Promise<void> {
    if (windowCount.value >= maxWindows) {
        return;
    }

    let row =
        rows.value.find(
            (row) =>
                row.windows.some((window) => window.id === preferredWindowId) &&
                row.windows.length < 2,
        ) ?? rows.value.find((row) => row.windows.length < 2);

    if (!row) {
        row = createRow();
    }

    row.windows.push(createWindow());
    await nextTick();
    rearrangeWindows(false);
}

async function closeWindow(windowId: number): Promise<void> {
    if (windowCount.value <= 1 || closingWindowId.value !== null) return;

    const row = rows.value.find((row) =>
        row.windows.some((window) => window.id === windowId),
    );

    if (!row) {
        return;
    }

    closingWindowId.value = windowId;

    try {
        await closeTerminal(windowId);

        row.windows = row.windows.filter((window) => window.id !== windowId);
        rows.value = rows.value.filter((row) => row.windows.length > 0);

        if (focusedWindowId.value === windowId) {
            enterFocusMode(windows.value[0]?.id);
        }

        await nextTick();
        rearrangeWindows(false);
    } catch {

        // A failed shell close keeps its window and connection error visible.
    } finally {
        closingWindowId.value = null;
    }
}

function rearrangeWindows(equalArea = true): void {
    const firstRow = rows.value[0];

    if (rows.value.length > 1 && firstRow) {
        const size = equalArea
            ? (firstRow.windows.length / windowCount.value) * 100
            : 50;
        rowPanels.get(firstRow.id)?.resize(size);
    }

    for (const row of rows.value) {
        const firstWindow = row.windows[0];

        if (row.windows.length > 1 && firstWindow !== undefined) {
            windowPanels.get(firstWindow.id)?.resize(50);
        }
    }
}

// endregion

// region --- Focus Mode -----------------------------------------------------------------------------------------------------------------------------
function enterFocusMode(
    windowId = focusedWindowId.value ?? windows.value[0]?.id,
): void {
    focusedWindowId.value = windowId ?? null;
}

function exitFocusMode(): void {
    focusedWindowId.value = null;
}

// endregion
</script>

<template>
    <Head />

    <main class="flex h-full min-h-0 flex-col text-foreground">

        <!-- Terminal workspace actions -->
        <ContextMenu>
            <ContextMenuTrigger as-child>
                <div class="flex h-full min-h-0 min-w-0 p-4">
                    <div
                        v-show="focusedWindowId === null"
                        class="h-full min-h-0 w-full min-w-0">

                        <!-- Terminal rows and windows -->
                        <TerminalPanels />
                    </div>

                    <!-- Focus Mode -->
                    <div
                        v-show="focusedWindowId !== null"
                        class="flex h-full min-h-0 min-w-0 flex-1 gap-4">

                        <!-- Focused Window -->
                        <div
                            id="focused"
                            class="h-full min-h-0 min-w-0 flex-1" />

                        <!-- Unfocused Windows -->
                        <aside
                            v-show="previewWindows.length"
                            class="flex min-h-0 w-48 max-w-1/3 shrink-0 flex-col gap-4 overflow-y-auto">
                            <div
                                v-for="terminalWindow in windows"
                                v-show="terminalWindow.id !== focusedWindowId"
                                :key="terminalWindow.id"
                                class="relative aspect-square min-h-0 w-full min-w-0 shrink-0">
                                <div
                                    :id="`unfocused-${terminalWindow.id}`"
                                    class="absolute inset-0 overflow-hidden" />
                            </div>
                        </aside>
                    </div>

                    <Teleport
                        v-for="terminalWindow in windows"
                        :key="terminalWindow.id"
                        defer
                        :to="windowTarget(terminalWindow.id)">
                        <TerminalWindowView
                            v-model:name="terminalWindow.name"
                            :window-id="terminalWindow.id"
                            :preview="
                                focusedWindowId !== null &&
                                focusedWindowId !== terminalWindow.id
                            "
                            :maximized="focusedWindowId === terminalWindow.id"
                            :can-add-window="windowCount < maxWindows"
                            :can-close-window="
                                windowCount > 1 && closingWindowId === null
                            "
                            :can-rearrange="windowCount > 1"
                            @activate="enterFocusMode(terminalWindow.id)"
                            @toggle-maximize="
                                focusedWindowId === terminalWindow.id
                                    ? exitFocusMode()
                                    : enterFocusMode(terminalWindow.id)
                            "
                            @new-window="newWindow(terminalWindow.id)"
                            @close-window="closeWindow(terminalWindow.id)"
                            @rearrange="rearrangeWindows()" />
                    </Teleport>
                </div>
            </ContextMenuTrigger>

            <ContextMenuContent>

                <!-- Create terminal window -->
                <ContextMenuItem
                    :disabled="windowCount >= maxWindows"
                    @select="newWindow()">
                    <Plus />
                    New
                </ContextMenuItem>

                <!-- Arrange terminal windows -->
                <ContextMenuItem
                    :disabled="windowCount < 2"
                    @select="rearrangeWindows()">
                    <LayoutGrid />
                    Arrange
                </ContextMenuItem>
            </ContextMenuContent>
        </ContextMenu>
    </main>
    <ActionPicker :data="actionPickerData" />
</template>
