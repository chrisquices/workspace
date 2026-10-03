<script setup lang="ts">
import {
    LayoutGrid,
    Maximize2,
    Minimize2,
    Plus,
    SquareTerminal,
    X,
} from '@lucide/vue';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuItem,
    ContextMenuLabel,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from 'workspace-packages/ui/context-menu';
import {
    Editable,
    EditableArea,
    EditableInput,
    EditablePreview,
} from 'workspace-packages/ui/editable';
import TerminalSurface from '@/components/TerminalSurface.vue';

const props = withDefaults(
    defineProps<{
        windowId: number;
        preview?: boolean;
        maximized?: boolean;
        canAddWindow: boolean;
        canCloseWindow: boolean;
        canRearrange: boolean;
    }>(),
    {
        preview: false,
        maximized: false,
    },
);

const name = defineModel<string>('name', { required: true });
const emit = defineEmits<{
    activate: [];
    'toggle-maximize': [];
    'new-window': [];
    'close-window': [];
    rearrange: [];
}>();
</script>

<template>

    <!-- Terminal window actions -->
    <ContextMenu>
        <ContextMenuTrigger as-child>
            <div
                class="relative flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-surface outline-none focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset"
                :tabindex="props.preview ? -1 : 0">
                <header
                    :class="[
                        'flex shrink-0 items-center gap-2 border-b border-border',
                        props.preview ? 'h-control-height-sm px-2' : 'h-topbar-height-sm px-3',
                    ]"
                    @dblclick="emit('toggle-maximize')">
                    <SquareTerminal
                        :class="['shrink-0 text-foreground-muted', props.preview ? 'size-3' : 'size-4']" />

                    <!-- Rename terminal window -->
                    <Editable
                        v-model="name"
                        select-on-focus
                        :readonly="props.preview"
                        class="w-auto max-w-full min-w-0"
                        placeholder="Window name"
                        @dblclick.stop>
                        <EditableArea class="max-w-full flex-initial">
                            <EditablePreview
                                as="h2"
                                :class="[
                                    'block w-auto max-w-full truncate font-medium',
                                    props.preview ? 'h-control-height-xs px-1 text-xs md:text-xs' : 'h-control-height-sm px-2 text-sm',
                                ]" />
                            <EditableInput class="field-sizing-content h-control-height-sm w-auto max-w-full px-2 text-sm font-medium" />
                        </EditableArea>
                    </Editable>
                </header>

                <TerminalSurface
                    :window-id="props.windowId"
                    :preview="props.preview" />

                <button
                    v-if="props.preview"
                    type="button"
                    class="absolute inset-0 cursor-pointer rounded-lg outline-none hover:ring-1 hover:ring-ring/50 hover:ring-inset focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                    @click="emit('activate')" />
            </div>
        </ContextMenuTrigger>

        <ContextMenuContent>

            <!-- Label -->
            <ContextMenuLabel> <SquareTerminal /> <span class="truncate">{{ name }}</span> </ContextMenuLabel>

            <!-- Separator -->
            <ContextMenuSeparator />

            <!-- Create terminal window -->
            <ContextMenuItem
                :disabled="!props.canAddWindow"
                @select="emit('new-window')">
                <Plus />
                New
            </ContextMenuItem>

            <!-- Focus terminal window -->
            <ContextMenuItem
                @select="
                    props.preview ? emit('activate') : emit('toggle-maximize')
                ">
                <Minimize2 v-if="props.maximized" />
                <Maximize2 v-else />
                {{ props.maximized ? 'Unfocus' : 'Focus' }}
            </ContextMenuItem>

            <!-- Arrange terminal windows -->
            <ContextMenuItem
                :disabled="!props.canRearrange"
                @select="emit('rearrange')">
                <LayoutGrid />
                Arrange
            </ContextMenuItem>

            <!-- Separator -->
            <ContextMenuSeparator />

            <!-- Close terminal window -->
            <ContextMenuItem
                variant="destructive"
                :disabled="!props.canCloseWindow"
                @select="emit('close-window')">
                <X />
                Close
            </ContextMenuItem>
        </ContextMenuContent>
    </ContextMenu>
</template>
