<script setup lang="ts">
import type {ToastSnapshot} from 'workspace-packages/ui-engines/toast';
import {onBeforeUnmount, shallowRef} from 'vue';
import {CircleCheck, CircleX, Info, X} from '@lucide/vue';
import {Button} from 'workspace-packages/ui/button';
import {createToastHost} from '#ui/components/toast/toast';

const notifications = shallowRef<ToastSnapshot[]>([]);
const host = createToastHost(function (state) {
    notifications.value = state.visible;
});

onBeforeUnmount(host.destroy);
</script>

<template>
    <section data-slot="toast-host" class="pointer-events-none fixed inset-x-4 top-4 z-toast flex flex-col gap-3 sm:left-auto sm:w-96">
        <div
            v-for="notification in notifications"
            :key="notification.id"
            :role="notification.variant === 'error' ? 'alert' : 'status'"
            :data-variant="notification.variant"
            class="pointer-events-auto flex items-start gap-3 rounded-xl border border-border bg-surface p-4 text-surface-foreground shadow-popover">
            <CircleCheck v-if="notification.variant === 'success'" class="mt-0.5 size-5 shrink-0 text-success" />
            <CircleX v-else-if="notification.variant === 'error'" class="mt-0.5 size-5 shrink-0 text-destructive" />
            <Info v-else class="mt-0.5 size-5 shrink-0 text-info" />

            <p class="min-w-0 flex-1 whitespace-pre-wrap text-sm leading-6 [overflow-wrap:anywhere]">{{ notification.title }}</p>

            <!-- Dismiss notification -->
            <Button type="button" variant="ghost" size="icon-xs" @click="host.dismiss(notification)">
                <X />
                <span class="sr-only">Dismiss notification</span>
            </Button>
        </div>
    </section>
</template>
