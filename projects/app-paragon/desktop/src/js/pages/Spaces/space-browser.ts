import { computed, reactive, ref, shallowRef, watch } from "vue";
import { useEventListener } from "@vueuse/core";
import { formatFileSize } from "@/lib/file-size";
import { listFolder } from "@/lib/bridge";
import type { FolderEntry } from "@/types/bridge";
import type { SpaceCollection, SpaceItem } from "@/types/space";

const dateFormat = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
});

function itemFor(entry: FolderEntry, parent: string, space: string): SpaceItem {
    const name = entry.name;
    const extension = entry.kind === "file" && name.includes(".")
        ? name
                .split(".")
                .pop()!
                .toLowerCase()
        : "";
    const type = entry.kind === "folder"
        ? "folder"
        : /^(png|jpe?g|gif|webp|avif|heic|tiff?|bmp|svg)$/.test(extension)
            ? "image"
            : /^(mov|mp4|m4v|webm|mkv|avi)$/.test(extension)
                ? "video"
                : /^(mp3|wav|aac|m4a|flac|ogg|aiff)$/.test(extension) ? "audio" : "file";
    const size = Number(entry.size ?? 0);
    const createdAt = entry.createdAt ? Number(entry.createdAt) * 1000 : undefined;

    return {
        uid: parent + "/" + name,
        name: name,
        type: type,
        extension: extension,
        size: size,
        createdAt: createdAt,
        source: type === "folder" || type === "file"
            ? ""
            : "paragon-media://library/" + [space, ...parent.split("/"), name]
                .map(encodeURIComponent)
                .join("/"),
        sizeFormatted: entry.size === undefined ? undefined : formatFileSize(size),
        createdAtFormatted: createdAt === undefined ? undefined : dateFormat.format(createdAt),
    };
}

export function useSpaceBrowser(space: () => FolderEntry) {
    const name = space().name;

    // region --- Collection navigation --------------------------------------------------------------------------------
    const collections = shallowRef<SpaceCollection[]>([]);
    const selectedSpace = computed(() => ({
        ...space(),
        uid: name,
        collections: collections.value,
    }));
    const location = ref("");
    const path = computed(() => location.value ? location.value.split("/") : []);
    const selectedCollection = computed(() => collections.value.find(function (entry) { return (entry.uid === path.value[0]); }) ?? null);
    const items = shallowRef<SpaceItem[]>([]);
    const selectedFolder = computed(() => path.value.length > 1
        ? {
                name: path.value.at(-1)!,
                uid: location.value,
            }
        : null);

    function browse(uid: string) {
        location.value = uid;
    }
    // endregion

    // region --- Live directory listings ------------------------------------------------------------------------------
    const revision = ref(0);
    const loading = ref(true);
    const error = ref("");

    useEventListener(window, "paragon-folder-change", function () { return (revision.value++); });

    watch(
        [location, revision],
        async function ([uid], [previous], onCleanup) {
            let stale = false;

            onCleanup(function () { stale = true; });

            loading.value = true;
            error.value = "";
            if (uid !== previous) items.value = [];

            try {
                const [space, folder] = await Promise.all([
                    listFolder([name]),
                    uid ? listFolder([name, ...path.value]) : undefined,
                ]);

                if (stale) return;

                collections.value = space.path.length
                    ? space.entries
                            .map(function (entry) {
                                return (({
                                    uid: entry.name,
                                    name: entry.name,
                                    recordId: entry.recordId,
                                    icon: entry.icon ?? null,
                                    position: Number(entry.position ?? Number.MAX_SAFE_INTEGER),
                                }));
                            })
                            .sort(function (a, b) { return (a.position - b.position); })
                    : [];
                if (!folder) return;

                // Swift returns the closest surviving parent when a directory disappears.
                const actual = folder.path
                    .slice(1)
                    .join("/");

                if (uid !== actual) {
                    browse(actual);

                    return;
                }

                items.value = folder.entries.map(function (entry) { return (itemFor(entry, uid, name)); });
            } catch (cause) {
                if (stale) return;

                items.value = [];
                error.value = cause instanceof Error ? cause.message : String(cause);
            } finally {
                if (!stale) loading.value = false;
            }
        },
        {
            immediate: true,
        },
    );
    // endregion

    return reactive({
        selectedSpace: selectedSpace,
        selectedCollection: selectedCollection,
        selectedFolder: selectedFolder,
        items: items,
        location: location,
        browse: browse,
        loading: loading,
        error: error,
    });
}
