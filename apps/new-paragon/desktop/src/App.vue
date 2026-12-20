<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { listFolder, type FolderEntry } from "./bridge";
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
    window.addEventListener("paragon-folder-change", syncSpaces);
    void syncSpaces();
});

onUnmounted(() => window.removeEventListener("paragon-folder-change", syncSpaces));
// endregion
</script>

<template>
    <AppLayout :home="home" :spaces="spaces" :active-space="activeSpace" :busy="busy" @home="home = true" @browse="openSpaces">
        <SpacesShow v-if="!home && activeSpace" :key="activeSpace" :space="activeSpace" />
        <SpacesIndex v-else-if="!home" :spaces="spaces" :busy="busy" :error="loadError" @select="openSpaces([$event])" />
    </AppLayout>
</template>
