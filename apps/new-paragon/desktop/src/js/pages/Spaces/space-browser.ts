import { computed, reactive, ref, shallowReactive, shallowRef, watch } from "vue";
import { useEventListener } from "@vueuse/core";
import { formatFileSize } from "@/lib/file-size";
import { listFolder, type FolderEntry, type IndexedEntry, type MediaProperties } from "../../../bridge";

export type SpaceCollection = { uid: string; name: string; recordId?: string; icon: string | null; position: number };
export type SpaceItem = {
    uid: string;
    recordId?: string;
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

function itemFor(entry: FolderEntry, parent: string, space: string, indexed: IndexedEntry | undefined,
                 media: Map<string, MediaProperties>): SpaceItem {
    const name = entry.name;
    const extension = entry.kind === "file" && name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
    const type = entry.kind === "folder" ? "folder"
        : /^(png|jpe?g|gif|webp|avif|heic|tiff?|bmp|svg)$/.test(extension) ? "image"
        : /^(mov|mp4|m4v|webm|mkv|avi)$/.test(extension) ? "video"
        : /^(mp3|wav|aac|m4a|flac|ogg|aiff)$/.test(extension) ? "audio" : "file";
    const record = indexed && indexed.identity === entry.identity ? indexed : undefined;
    const supportsThumbnail = type !== "folder" && (type !== "file" || extension === "pdf");
    const key = record?.revision ? record.recordId + "?v=" + record.revision : undefined;
    const size = Number(entry.size ?? 0);
    const createdAt = entry.createdAt ? Number(entry.createdAt) * 1000 : undefined;
    return {
        uid: parent + "/" + name, name, type, extension, size, createdAt,
        recordId: record?.recordId,
        supportsThumbnail,
        thumbnailUrl: supportsThumbnail && key ? "paragon-media://thumbnail/" + key : null,
        thumbnailAnimatedUrl: type === "video" && key ? "paragon-media://animated/" + key : null,
        previewFiles: record?.previews ? record.previews.split(",").map(child => "paragon-media://thumbnail/" + child) : undefined,
        get dimensions() { return key ? media.get(key)?.dimensions : undefined; },
        get durationFormatted() { return key ? media.get(key)?.durationFormatted : undefined; },
        get artist() { return key ? media.get(key)?.artist : undefined; },
        source: type === "folder" || type === "file" ? "" :
            "paragon-media://library/" + [space, ...parent.split("/"), name].map(encodeURIComponent).join("/"),
        sizeFormatted: entry.size === undefined ? undefined : formatFileSize(size),
        createdAtFormatted: createdAt === undefined ? undefined : dateFormat.format(createdAt),
    };
}

export function useSpaceBrowser(space: () => FolderEntry) {
    const name = computed(() => space().name);
    // region --- Collection navigation
    const collections = shallowRef<SpaceCollection[]>([]);
    const selectedSpace = computed(() => ({ ...space(), uid: name.value, collections: collections.value }));
    const location = ref("");
    const path = computed(() => location.value ? location.value.split("/") : []);
    const selectedCollection = computed(() => collections.value.find(entry => entry.uid === path.value[0]) ?? null);
    const entries = shallowRef<FolderEntry[]>([]);
    const selectedFolder = computed(() => path.value.length > 1
        ? { name: path.value.at(-1)!, uid: location.value } : null);

    function browse(uid: string) {
        location.value = uid;
    }
    // endregion

    // region --- Indexed file metadata
    const media = shallowReactive(new Map<string, MediaProperties>());
    const records = shallowRef(new Map<string, IndexedEntry>());
    const items = computed(() => entries.value.map(entry =>
        itemFor(entry, location.value, name.value, records.value.get(entry.name), media)));
    const indexRevision = ref(0);
    useEventListener(window, "paragon-index-change", () => indexRevision.value++);
    useEventListener(window, "paragon-media-info", ({ detail }) => {
        media.set(detail.uid + "?v=" + detail.revision, detail.properties);
    });

    watch([location, name, indexRevision], async ([uid, currentSpace], [previous, previousSpace], onCleanup) => {
        if (uid !== previous || currentSpace !== previousSpace) {
            records.value = new Map();
            media.clear();
        }
        if (!uid) return;
        let stale = false;
        onCleanup(() => { stale = true; });
        try {
            const result = await window.webkit.messageHandlers.directoryInfo.postMessage([currentSpace, ...path.value]);
            if (!stale) records.value = new Map(result.map(record => [record.name, record]));
        } catch (cause) {
            if (!stale) console.error("Could not load indexed file properties", cause);
        }
    }, { immediate: true });
    // endregion

    // region --- Live directory listings
    const revision = ref(0);
    const loading = ref(true);
    const error = ref("");
    useEventListener(window, "paragon-folder-change", () => revision.value++);

    watch(name, () => {
        collections.value = [];
        browse("");
    }, { flush: "sync" });
    watch([location, name, revision], async ([uid, currentSpace], [previous, previousSpace], onCleanup) => {
        let stale = false;
        onCleanup(() => { stale = true; });
        loading.value = true;
        error.value = "";
        if (uid !== previous || currentSpace !== previousSpace) entries.value = [];
        if (!currentSpace) {
            loading.value = false;
            return;
        }

        try {
            const [space, folder] = await Promise.all([
                listFolder([currentSpace]),
                uid ? listFolder([currentSpace, ...path.value]) : undefined,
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
            entries.value = folder.entries;
        } catch (cause) {
            if (stale) return;
            entries.value = [];
            error.value = cause instanceof Error ? cause.message : String(cause);
        } finally {
            if (!stale) loading.value = false;
        }
    }, { immediate: true });
    // endregion

    // region --- Available file types
    const fileTypeGroups = computed(() => {
        const groups = new Map<string, FileTypeGroup>();
        const seen = new Set<string>();
        const labels = { image: "Images", audio: "Audio", video: "Videos", file: "Files" };
        for (const { type, extension } of items.value) {
            if (type === "folder" || seen.has(extension)) continue;
            seen.add(extension);
            if (!groups.has(type)) groups.set(type, { type, label: labels[type], formats: [] });
            groups.get(type)!.formats.push({ key: "extension:" + extension, label: extension.toUpperCase() || "No extension" });
        }
        return [...groups.values()];
    });
    // endregion

    return reactive({ fileTypeGroups, selectedSpace, selectedCollection, selectedFolder, items, location, browse, loading, error });
}
