<script setup lang="ts">
import '@xterm/xterm/css/xterm.css';
import {
    computed,
    nextTick,
    onActivated,
    onBeforeUnmount,
    onDeactivated,
    onMounted,
    ref,
    shallowRef,
    watch,
} from 'vue';
import { getTerminal } from '@/services/terminal';
import type { TerminalHandle } from '@/services/terminal';

const props = defineProps<{
    windowId: number;
    preview: boolean;
}>();

const container = ref<HTMLDivElement | null>(null);
const terminal = shallowRef<TerminalHandle | null>(null);
const available = ref(true);
const error = ref('');
const phase = computed(() => terminal.value?.state.phase ?? 'starting');
const message = computed(() => error.value || terminal.value?.state.message);
let disposed = false;
let active = true;

onMounted(async () => {
    available.value = !!window.escodeTerminal;

    if (!available.value) return;

    try {
        const handle = await getTerminal(props.windowId);

        if (disposed || !container.value) return;

        terminal.value = handle;

        if (active) handle.attach(container.value, props.preview);
    } catch (reason) {
        if (!disposed) {
            error.value =
                reason instanceof Error
                    ? reason.message
                    : 'Unable to open the terminal.';
        }
    }
});

onActivated(() => {
    active = true;

    if (container.value) terminal.value?.attach(container.value, props.preview);
});

onDeactivated(() => {
    active = false;

    if (container.value) terminal.value?.detach(container.value);
});

watch(
    () => props.preview,
    async (preview, wasPreview) => {
        await nextTick();

        if (disposed || !active) return;

        terminal.value?.setPreview(preview);

        if (wasPreview && !preview) terminal.value?.focus();
    },
);

onBeforeUnmount(() => {
    disposed = true;

    if (container.value) terminal.value?.detach(container.value);
});
</script>

<template>
    <div
        :class="['relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden text-foreground', props.preview ? 'p-1.5' : 'p-3']">
        <div ref="container" class="min-h-0 min-w-0 flex-1 text-foreground" />

        <p
            v-if="message"
            :class="[
                'shrink-0 pt-2 text-xs break-words',
                phase === 'error' || error ? 'text-destructive' : 'text-foreground-muted',
            ]"
            :role="phase === 'error' || error ? 'alert' : 'status'">
            {{ message }}
        </p>

        <div
            v-if="
                !available ||
                (!message && (phase === 'starting' || phase === 'closing'))
            "
            class="absolute inset-0 flex items-center justify-center p-3 text-center text-xs text-foreground-muted"
            role="status">
            <span v-if="!available">Open Escode in the desktop app to use the terminal.</span
            >
            <span v-else>{{
                phase === 'closing' ? 'Closing terminal…' : 'Starting terminal…'
            }}</span>
        </div>
    </div>
</template>

<style scoped>
/* xterm's viewport sits behind the transparent terminal screen. */
:deep(.xterm .xterm-viewport) {
    background-color: transparent;
}
</style>
