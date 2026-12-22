import { ref, shallowRef, watch } from "vue";
import { useEventListener } from "@vueuse/core";
import type { FileTag } from "../../bridge";

export function useFileTags(recordId: () => string | undefined) {
    const tags = shallowRef<FileTag[]>([]);
    const generatingTags = ref(false);
    const tagError = ref("");
    const revision = ref(0);
    useEventListener(window, "paragon-tags-changed", ({ detail }) => {
        if (detail === recordId()) revision.value++;
    });
    watch([recordId, revision], async ([uid], [previous], onCleanup) => {
        if (uid !== previous) {
            tags.value = [];
            generatingTags.value = false;
        }
        tagError.value = "";
        if (!uid) return;
        let stale = false;
        onCleanup(() => { stale = true; });
        try {
            const result = await window.webkit.messageHandlers.fileTags.postMessage({ action: "list", uid });
            if (stale) return;
            tags.value = result.tags;
            generatingTags.value = result.generating;
        } catch (error) {
            if (!stale) tagError.value = error instanceof Error ? error.message : String(error);
        }
    }, { immediate: true });

    return { tags, generatingTags, tagError };
}
