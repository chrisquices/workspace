<script setup lang="ts">
import { onMounted, ref } from "vue";
import { listFolder, type FolderEntry } from "../bridge";

const path = ref<string[]>([]);
const entries = ref<FolderEntry[]>([]);
const busy = ref(false);
const error = ref("");

async function browse(destination: string[]) {
    if (busy.value) return;
    busy.value = true;
    error.value = "";
    try {
        entries.value = await listFolder(destination);
        path.value = destination;
    } catch (reason) {
        error.value = reason instanceof Error ? reason.message : String(reason);
    } finally {
        busy.value = false;
    }
}

onMounted(() => browse([]));
</script>

<template>
    <main class="min-h-screen bg-background p-8 font-sans text-foreground">
        <header class="flex items-center justify-between gap-4 border-b pb-5">
            <nav aria-label="Folder path" class="flex flex-wrap gap-2 font-medium">
                <button :disabled="busy" @click="browse([])">ParagonData</button>
                <template v-for="(part, index) in path" :key="index">
                    <span class="text-foreground-muted">/</span>
                    <button :disabled="busy" @click="browse(path.slice(0, index + 1))">{{ part }}</button>
                </template>
            </nav>
            <button class="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground" :disabled="busy" @click="browse(path)">Refresh</button>
        </header>
        <p v-if="error" role="alert" class="mt-6">{{ error }}</p>
        <p v-else-if="!busy && !entries.length" class="mt-6 text-foreground-muted">
            {{ !path.length ? "No spaces yet. Add a folder in Downloads/ParagonData." : path.length === 1 ? "No collections yet." : "This folder is empty." }}
        </p>
        <ul class="divide-y text-sm" :aria-busy="busy">
            <li v-for="entry in entries" :key="entry.name">
                <span v-if="entry.kind === 'file'" class="block py-3 break-all">{{ entry.name }}</span>
                <button v-else class="flex w-full justify-between gap-4 py-3 text-left hover:underline" :disabled="busy" @click="browse([...path, entry.name])">
                    <span class="break-all">{{ entry.name }}</span>
                    <span class="capitalize text-foreground-muted">{{ entry.kind }}</span>
                </button>
            </li>
        </ul>
    </main>
</template>
