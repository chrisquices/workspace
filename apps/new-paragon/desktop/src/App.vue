<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { listFolder, type FolderEntry } from "./bridge";
import DialogNewFolder from "./js/pages/Spaces/partials/DialogNewFolder.vue";
import AlertDialogDeleteFile from "./js/pages/Spaces/partials/AlertDialogDeleteFile.vue";
import { files } from "./js/lib/file-actions";
import AppLayout from "./js/layouts/AppLayout.vue";
import SpacesShow from "./js/pages/Spaces/Show.vue";
import SpacesIndex from "./js/pages/Spaces/Index.vue";

// region --- Navigation
const home = ref(false);
const activeSpace = ref<string>();

function openSpaces(path: string[]) {
    home.value = false;
    activeSpace.value = path[0];
}
// endregion

// region --- Sidebar spaces
const spaces = ref<FolderEntry[]>([]);
const busy = ref(false);
const loadError = ref("");
const indexError = ref("");

function indexStatus(event: Event) {
    indexError.value = event instanceof CustomEvent ? event.detail : "";
}

let pending = false;

async function syncSpaces() {
    if (busy.value) {
        pending = true;
        return;
    }
    busy.value = true;
    try {
        spaces.value = (await listFolder([])).entries;
        loadError.value = "";
        if (!spaces.value.some(space => space.name === activeSpace.value)) {
            activeSpace.value = undefined;
        }
    } catch (error) {
        spaces.value = [];
        activeSpace.value = undefined;
        loadError.value = error instanceof Error ? error.message : String(error);
    } finally {
        busy.value = false;
        if (pending) {
            pending = false;
            void syncSpaces();
        }
    }
}

onMounted(() => {
    window.addEventListener("paragon-index-status", indexStatus);
    window.addEventListener("paragon-folder-change", syncSpaces);
    void syncSpaces();
});

onUnmounted(() => {
    window.removeEventListener("paragon-index-status", indexStatus);
    window.removeEventListener("paragon-folder-change", syncSpaces);
});
// endregion
</script>

<template>
    <AppLayout :home="home" :spaces="spaces" :active-space="activeSpace" :busy="busy" @home="home = true" @browse="openSpaces">
        <SpacesShow v-if="!home && activeSpace" :key="activeSpace" :space="activeSpace" />
        <SpacesIndex v-else-if="!home" :spaces="spaces" :busy="busy" :error="loadError" @select="openSpaces([$event])" />
    </AppLayout>
    <div v-if="indexError" role="status" class="fixed inset-x-4 bottom-16 z-50 mx-auto w-fit max-w-full rounded-lg border border-border bg-surface p-4 text-sm shadow-lg">
        File indexing paused. Retrying automatically. {{ indexError }}
    </div>
    <DialogNewFolder />
    <AlertDialogDeleteFile />
    <div v-if="!files.prompt && (files.error || files.processing)" class="fixed inset-x-4 bottom-4 z-50 mx-auto flex w-fit max-w-full items-center gap-4 rounded-lg border border-border bg-surface p-4 text-sm shadow-lg">
        <span v-if="files.error" role="alert">{{ files.error }}</span>
        <span v-else role="status">Working…</span>
        <button v-if="files.error" type="button" @click="files.error = ''">Dismiss</button>
    </div>
</template>
