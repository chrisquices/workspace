import { computed, reactive, ref, shallowReactive, shallowRef, watch } from "vue";
import { useEventListener } from "@vueuse/core";
import { useFileFilters } from "@/lib/file-filters";
import { supportedFileTypeGroups } from "@/lib/upload-constraints";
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
    width?: number;
    height?: number;
    duration?: number;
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
    function numericProperty(property: "width" | "height" | "duration") {
        const value = key ? media.get(key)?.[property] : undefined;
        return value === undefined ? undefined : Number(value);
    }
    const size = Number(entry.size ?? 0);
    const createdAt = entry.createdAt ? Number(entry.createdAt) * 1000 : undefined;
    return {
        uid: parent + "/" + name, name, type, extension, size, createdAt,
        recordId: record?.recordId,
        supportsThumbnail,
        thumbnailUrl: supportsThumbnail && key ? "paragon-media://thumbnail/" + key : null,
        thumbnailAnimatedUrl: type === "video" && key ? "paragon-media://animated/" + key : null,
        previewFiles: record?.previews ? record.previews.split(",").map(child => "paragon-media://thumbnail/" + child) : undefined,
        get width() { return numericProperty("width"); },
        get height() { return numericProperty("height"); },
        get duration() { return numericProperty("duration"); },
        get dimensions() { return key ? media.get(key)?.dimensions : undefined; },
        get durationFormatted() { return key ? media.get(key)?.durationFormatted : undefined; },
        get artist() { return key ? media.get(key)?.artist : undefined; },
        source: type === "folder" || type === "file" ? "" :
            "paragon-media://library/" + [space, ...parent.split("/"), name].map(encodeURIComponent).join("/"),
        sizeFormatted: entry.size === undefined ? undefined : formatFileSize(size),
        createdAtFormatted: createdAt === undefined ? undefined : dateFormat.format(createdAt),
    };
}

export function useSpaceBrowser(space: () => FolderEntry, location = ref("")) {
    const name = computed(() => space().name);
    // region --- Collection navigation
    const collections = shallowRef<SpaceCollection[]>([]);
    const selectedSpace = computed(() => ({ ...space(), uid: name.value, collections: collections.value }));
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

    // region --- File Filters
    const query = ref("");
    const fileFilters = useFileFilters(() => {
        const term = query.value.trim().toLocaleLowerCase();
        return term ? items.value.filter(item => item.name.toLocaleLowerCase().includes(term)) : items.value;
    });

    watch([location, name], () => {
        query.value = "";
        fileFilters.types = null;
    });

    function clearSearch() {
        if (fileFilters.isFiltered) fileFilters.types = null;
        else query.value = "";
    }

    const fileTypeGroups = computed(() => {
        // Keep the standard families even in empty folders, plus any other formats on disk.
        const groups = supportedFileTypeGroups.map(group => ({ ...group, formats: [...group.formats] }));
        const seen = new Set(groups.flatMap(group => group.formats.map(format => format.key)));
        for (const { type, extension } of items.value) {
            const key = "extension:" + extension;
            if (type === "folder" || seen.has(key)) continue;
            seen.add(key);
            const family = type === "file" ? "documents" : type;
            groups.find(group => group.type === family)?.formats.push({ key, label: extension.toUpperCase() || "No extension" });
        }
        return groups;
    });
    // endregion

    // region --- Media Sorting
    const mediaSortTypes: Partial<Record<typeof fileFilters.sortBy, SpaceItem["type"][]>> = {
        width: ["image", "video"],
        height: ["image", "video"],
        duration: ["audio", "video"],
        artist: ["audio"],
    };
    watch([items, () => fileFilters.sortBy], async ([entries, field], _, onCleanup) => {
        const types = mediaSortTypes[field];
        if (!types) return;
        const pending: string[] = [];
        for (const item of entries) {
            if (!types.includes(item.type)) continue;
            const record = records.value.get(item.name);
            if (item.recordId && record?.revision && !media.has(item.recordId + "?v=" + record.revision)) {
                pending.push(item.recordId);
            }
        }
        let stale = false;
        onCleanup(() => { stale = true; });
        for (let index = 0; index < pending.length; index += 32) {
            try {
                const batch = await window.webkit.messageHandlers.mediaProperties.postMessage(pending.slice(index, index + 32));
                if (stale) return;
                for (const [key, properties] of Object.entries(batch)) media.set(key, properties);
            } catch (cause) {
                if (!stale) console.error("Could not read media properties", cause);
                return;
            }
        }
    });
    // endregion

    return reactive({ query, clearSearch, fileFilters, fileTypeGroups, selectedSpace, selectedCollection,
        selectedFolder, items, location, browse, loading, error });
}
