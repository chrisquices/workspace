<script setup lang="ts">
import { ref } from 'vue';
import { Button } from 'workspace-packages/ui/button';

const activeTab = ref<'preview' | 'terminal'>('preview');

function showPreview(): void {
    activeTab.value = 'preview';
}
function showTerminal(): void {
    activeTab.value = 'terminal';
}
</script>

<template>
    <section class="flex h-full min-h-0 flex-col overflow-hidden">
        <div class="flex h-header-height shrink-0 items-center gap-1 overflow-x-auto border-b border-border px-2">


        <!-- Preview -->
            <Button type="button" :variant="activeTab === 'preview' ? 'secondary' : 'ghost'" size="xs" @click="showPreview">
                Preview
            </Button>

            <!-- Terminal -->
            <Button type="button" :variant="activeTab === 'terminal' ? 'secondary' : 'ghost'" size="xs" @click="showTerminal">
                Terminal
            </Button>
        </div>

        <div v-if="activeTab === 'preview'" class="min-h-0 flex-1" />

        <div
            v-else
            class="min-h-0 flex-1 overflow-auto px-3 py-2 font-mono text-xs leading-5 text-foreground-muted">
            <p>
                <span class="text-primary">~</span>
                <span class="text-foreground">npm run dev</span>
            </p>
            <p>VITE v7.0.0 ready in 234 ms</p>
            <p>➜ Local: http://localhost:5173/</p>
        </div>
    </section>
</template>
