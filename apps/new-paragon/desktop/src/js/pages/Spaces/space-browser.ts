import { computed, reactive, ref, shallowRef, watch } from "vue";
import { useEventListener } from "@vueuse/core";
import { formatFileSize } from "@/lib/file-size";
import { listFolder, type FolderEntry } from "../../../bridge";

export type SpaceCollection = { uid: string; name: string; recordId?: string; icon: string | null; position: number };
export type SpaceItem = {
    uid: string;
    name: string;
    type: "folder" | "file" | "image" | "video" | "audio";
    extension: string;
    source: string;
    artist?: string | null;
    size: number;
    sizeFormatted?: string;
    createdAt?: number;
    createdAtFormatted?: string;
    dimensions?: string;
    durationFormatted?: string;
    thumbnailUrl?: string | null;
    thumbnailAnimatedUrl?: string | null;
    previewFiles?: string[];
    supportsThumbnail?: boolean;
    thumbnailPending?: boolean;
};
export type FileTypeGroup = { type: string; label: string; formats: { key: string; label: string }[] };

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

function itemFor(entry: FolderEntry, parent: string, space: string): SpaceItem {
    const name = entry.name;
    const extension = entry.kind === "file" && name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
    const type = entry.kind === "folder" ? "folder"
        : /^(png|jpe?g|gif|webp|avif|heic|tiff?|bmp|svg)$/.test(extension) ? "image"
        : /^(mov|mp4|m4v|webm|mkv|avi)$/.test(extension) ? "video"
        : /^(mp3|wav|aac|m4a|flac|ogg|aiff)$/.test(extension) ? "audio" : "file";
    const size = Number(entry.size ?? 0);
    const createdAt = entry.createdAt ? Number(entry.createdAt) * 1000 : undefined;
    return {
        uid: parent + "/" + name, name, type, extension, size, createdAt,
        source: type === "folder" || type === "file" ? "" :
            "paragon-media://library/" + [space, ...parent.split("/"), name].map(encodeURIComponent).join("/"),
        sizeFormatted: entry.size === undefined ? undefined : formatFileSize(size),
        createdAtFormatted: createdAt === undefined ? undefined : dateFormat.format(createdAt),
    };
}

export function useSpaceBrowser(space: () => FolderEntry) {
    const name = space().name;
    // region --- Collection navigation
    const collections = shallowRef<SpaceCollection[]>([]);
    const selectedSpace = computed(() => ({ ...space(), uid: name, collections: collections.value }));
    const location = ref("");
    const path = computed(() => location.value ? location.value.split("/") : []);
    const selectedCollection = computed(() => collections.value.find(entry => entry.uid === path.value[0]) ?? null);
    const items = shallowRef<SpaceItem[]>([]);
    const ancestors = computed(() => path.value.slice(1).map((name, index) => ({
        name, uid: path.value.slice(0, index + 2).join("/"),
    })));
    const selectedFolder = computed(() => ancestors.value.at(-1) ?? null);
    const folders = computed(() => [...ancestors.value, ...items.value.filter(item => item.type === "folder")]);

    function browse(uid: string) {
        location.value = uid;
    }
    // endregion

    // region --- Live directory listings
    const revision = ref(0);
    const loading = ref(true);
    const error = ref("");
    useEventListener(window, "paragon-folder-change", () => revision.value++);

    watch([location, revision], async ([uid], [previous], onCleanup) => {
        let stale = false;
        onCleanup(() => { stale = true; });
        loading.value = true;
        error.value = "";
        if (uid !== previous) items.value = [];

        try {
            const [space, folder] = await Promise.all([
                listFolder([name]),
                uid ? listFolder([name, ...path.value]) : undefined,
            ]);
            if (stale) return;
            collections.value = space.path.length ? space.entries.map(entry => ({
                uid: entry.name, name: entry.name, recordId: entry.recordId, icon: entry.icon ?? null,
                position: Number(entry.position ?? Number.MAX_SAFE_INTEGER),
            })).sort((a, b) => a.position - b.position) : [];
            if (!folder) return;

            // Swift returns the closest surviving parent when a directory disappears.
            const actual = folder.path.slice(1).join("/");
            if (uid !== actual) {
                browse(actual);
                return;
            }
            items.value = folder.entries.map(entry => itemFor(entry, uid, name));
        } catch (cause) {
            if (stale) return;
            items.value = [];
            error.value = cause instanceof Error ? cause.message : String(cause);
        } finally {
            if (!stale) loading.value = false;
        }
    }, { immediate: true });
    // endregion

    return reactive({ selectedSpace, selectedCollection, selectedFolder, folders, items, location, browse, loading, error });
}
