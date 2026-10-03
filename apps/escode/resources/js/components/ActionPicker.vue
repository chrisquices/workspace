<script lang="ts">
import type { Component } from 'vue';

export interface ActionPickerAction {
    id: string | number;
    icon: Component;
    name: string;
    callback: () => void | Promise<void>;
}
</script>

<script setup lang="ts">
import { Search } from '@lucide/vue';
import { ScrollArea } from 'workspace-packages/ui/scroll-area';
import {
    ListboxContent,
    ListboxFilter,
    ListboxItem,
    ListboxRoot,
} from 'reka-ui';
import {
    computed,
    onActivated,
    onBeforeUnmount,
    onDeactivated,
    onMounted,
    ref,
    toRaw,
    watch,
} from 'vue';

const props = defineProps<{ data: readonly ActionPickerAction[] }>();
const open = defineModel<boolean>('open', { default: false });
const dialog = ref<HTMLDialogElement>();
const listbox = ref<{ highlightFirstItem(): void }>();
const search = ref('');

const filteredActions = computed(() => {
    const query = search.value.trim().toLocaleLowerCase();

    return props.data.filter((action) =>
        action.name.toLocaleLowerCase().includes(query),
    );
});

function syncOpen(): void {
    if (!dialog.value) return;

    if (open.value) {
        if (!dialog.value.open) {
            search.value = '';
            dialog.value.showModal();
            listbox.value?.highlightFirstItem();
        }

        dialog.value.querySelector('input')?.focus({ preventScroll: true });
    } else {
        dialog.value.close();
    }
}

function close(): void {
    dialog.value?.close();
    open.value = false;
}

function execute(action: ActionPickerAction): void | Promise<void> {
    if (!dialog.value?.open) return;

    close();

    return action.callback();
}

function onShortcut(event: KeyboardEvent): void {
    if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.shiftKey
    ) {
        return;
    }
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'f') {
        return;
    }
    if (!dialog.value?.isConnected) return;

    event.preventDefault();
    event.stopPropagation();

    if (event.repeat) return;

    if (open.value) close();
    else open.value = true;
}

function activate(): void {
    document.addEventListener('keydown', onShortcut, true);
}

function deactivate(): void {
    document.removeEventListener('keydown', onShortcut, true);
    close();
}

watch(open, syncOpen, { flush: 'post' });
watch(filteredActions, () => listbox.value?.highlightFirstItem(), {
    flush: 'post',
});
onMounted(syncOpen);
onMounted(activate);
onActivated(activate);
onDeactivated(deactivate);
onBeforeUnmount(deactivate);
</script>

<template>
    <dialog
        ref="dialog"
        class="fixed inset-0 m-auto h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-xl border border-border bg-popover p-0 text-popover-foreground shadow-lg"
        @cancel.prevent="close"
        @click.self="close">
        <ListboxRoot
            ref="listbox"
            highlight-on-hover
            class="flex min-h-0 flex-col">
            <div
                class="flex h-12 shrink-0 items-center gap-3 border-b border-border px-4">
                <Search class="size-4 shrink-0 text-foreground-muted" />
                <ListboxFilter
                    v-model="search"
                    placeholder="Search actions…"
                    autocomplete="off"
                    :spellcheck="false"
                    class="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-foreground-muted" />
            </div>

            <!-- Scrollable actions -->
            <ScrollArea
                class="[&_[data-slot=scroll-area-viewport]]:max-h-[min(20rem,calc(100dvh-6rem))]">
                <ListboxContent class="p-1">
                    <ListboxItem
                        v-for="action in filteredActions"
                        :key="action.id"
                        :value="action.id"
                        class="flex min-h-10 cursor-default items-center gap-3 rounded-lg px-3 py-2 text-sm outline-none select-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
                        @mousedown.left.prevent
                        @select.prevent="execute(action)">
                        <component
                            :is="toRaw(action.icon)"
                            class="size-4 shrink-0" />
                        <span class="min-w-0 flex-1 truncate">{{
                            action.name
                        }}</span>
                    </ListboxItem>
                    <p
                        v-if="!filteredActions.length"
                        class="px-3 py-6 text-center text-sm text-foreground-muted">
                        No actions found.
                    </p>
                </ListboxContent>
            </ScrollArea>
        </ListboxRoot>
    </dialog>
</template>

<style scoped>
dialog {
    opacity: 0;
    transform: scale(0.97);
    transition:
        opacity 150ms ease,
        transform 150ms ease,
        display 150ms allow-discrete,
        overlay 150ms allow-discrete;
}

dialog[open] {
    opacity: 1;
    transform: scale(1);
}

dialog::backdrop {
    opacity: 0;
    transition:
        opacity 150ms ease,
        display 150ms allow-discrete,
        overlay 150ms allow-discrete;
}

dialog[open]::backdrop {
    opacity: 1;
}

@starting-style {
    dialog[open] {
        opacity: 0;
        transform: scale(0.97);
    }

    dialog[open]::backdrop {
        opacity: 0;
    }
}
</style>
