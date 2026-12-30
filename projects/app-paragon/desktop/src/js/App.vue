<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, useTemplateRef } from "vue";
import { listFolder } from "@/lib/bridge";
import type { FolderEntry } from "@/types/bridge";
import DialogSpaceSettings from "@/pages/Spaces/partials/DialogSpaceSettings.vue";
import DialogNewFolder from "@/pages/Spaces/partials/DialogNewFolder.vue";
import AlertDialogDeleteFile from "@/pages/Spaces/partials/AlertDialogDeleteFile.vue";
import { files } from "@/lib/file-actions";
import AppLayout from "@/layouts/AppLayout.vue";
import SpacesShow from "@/pages/Spaces/Show.vue";
import SpacesIndex from "@/pages/Spaces/Index.vue";

// region --- Navigation -----------------------------------------------------------------------------------------------
const home = ref(false);
const activeSpace = ref<string>();

function openSpaces(path: string[]) {
    home.value = false;
    activeSpace.value = path[0];
}

// endregion

// region --- Sidebar spaces -------------------------------------------------------------------------------------------
const spaces = ref<FolderEntry[]>([]);
const selectedSpace = computed(() => spaces.value.find(function (space) { return (space.name === activeSpace.value); }));
const dialogSpaceSettings = useTemplateRef<InstanceType<typeof DialogSpaceSettings>>("dialogSpaceSettings");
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
        const listing = await listFolder([]);
        const previous = selectedSpace.value;

        spaces.value = listing.entries;
        loadError.value = "";

        if (previous?.recordId) {
            activeSpace.value = spaces.value.find(function (space) { return (space.recordId === previous.recordId); })?.name;
        } else if (!selectedSpace.value) {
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

onMounted(function () {
    window.addEventListener("paragon-index-status", indexStatus);
    window.addEventListener("paragon-folder-change", syncSpaces);

    void syncSpaces();
});
onUnmounted(function () {
    window.removeEventListener("paragon-index-status", indexStatus);
    window.removeEventListener("paragon-folder-change", syncSpaces);
});
// endregion

</script>

<template>
    <AppLayout
        :home="home"
        :spaces="spaces"
        :active-space="activeSpace"
        :busy="busy"
        @home="home = true"
        @browse="openSpaces">
        <SpacesShow
            v-if="!home && selectedSpace"
            :key="selectedSpace.name"
            :space="selectedSpace"
            @settings="dialogSpaceSettings?.show($event)" />

        <SpacesIndex
            v-else-if="!home"
            :spaces="spaces"
            :busy="busy"
            :error="loadError"
            @select="openSpaces([$event])"
            @settings="dialogSpaceSettings?.show($event)" />

        <DialogSpaceSettings ref="dialogSpaceSettings" key="dialog-space-settings" />
    </AppLayout>

    <div v-if="indexError" class="fixed inset-x-4 bottom-16 z-50 mx-auto w-fit max-w-full rounded-lg border border-border bg-surface p-4 text-sm shadow-lg" role="status">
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

<style></style>
