import { computed, ref, shallowRef, watch } from "vue";
import { useEventListener } from "@vueuse/core";
import { Folder, FolderOpen } from "@lucide/vue";
import { folderTree } from "@/lib/bridge";
import type { FolderTreeEntry } from "@/types/bridge";
import { files } from "@/lib/file-actions";
import { useLocalPreference } from "@/lib/local-preferences";
import { useFolderHover } from "@/pages/Spaces/space-navigation";
import type { SpaceFolderNode } from "@/types/space";

const sort = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: "base",
});

function buildTree(entries: FolderTreeEntry[]) {
    const children = new Map<string, FolderTreeEntry[]>();
    const roots = new Map<string, { itemCount: string, folders: SpaceFolderNode[] }>();
    const byPath = new Map<string, SpaceFolderNode>();
    const paths = new Map<string, string>();

    for (const entry of entries) {
        if (!entry.parent) continue;

        const siblings = children.get(entry.parent) ?? [];

        siblings.push(entry);
        children.set(entry.parent, siblings);
    }

    function nodes(parent: FolderTreeEntry, path: string): SpaceFolderNode[] {
        const folders = children.get(parent.uid) ?? [];

        return folders
            .sort(function (a, b) { return (sort.compare(a.name, b.name)); })
            .map(function (folder) {
                const id = path + "/" + folder.name;
                const node = {
                    id: id,
                    recordId: folder.uid,
                    label: folder.name,
                    count: `(${folder.itemCount})`,
                    icon: Folder,
                    activeIcon: FolderOpen,
                    children: nodes(folder, id),
                };

                byPath.set(id, node);
                paths.set(folder.uid, id);

                return node;
            });
    }

    for (const entry of entries) {
        if (!entry.parent) {
            roots.set(entry.uid, {
                itemCount: entry.itemCount,
                folders: nodes(entry, entry.name),
            });
        }
    }

    return {
        roots: roots,
        byPath: byPath,
        paths: paths,
    };
}

export function useSpaceFolderTree(props: {
    selectedSpace: { recordId?: string }
    selectedFolder: { uid: string } | null
    hoveredFolderUid?: string
}) {

    // region --- Committed folder index -------------------------------------------------------------------------------
    const tree = shallowRef(buildTree([]));
    const revision = ref(0);

    useEventListener(window, "paragon-index-change", function () { return (revision.value++); });
    watch(
        [() => props.selectedSpace.recordId, revision],
        async function ([uid], [previous], onCleanup) {
            if (uid !== previous) tree.value = buildTree([]);
            if (!uid) return;

            let stale = false;

            onCleanup(function () { stale = true; });

            try {
                const entries = await folderTree(uid);

                if (!stale) tree.value = buildTree(entries);
            } catch (error) {
                if (!stale) {
                    files.error = error instanceof Error ? error.message : String(error);
                }
            }
        },
        {
            immediate: true,
        },
    );
    // endregion

    // region --- Folder expansion -------------------------------------------------------------------------------------
    // Navigation and drag targets use paths. Persist UUIDs so moves keep their expansion.
    const expanded = useLocalPreference("space.expanded-folder-uids");
    const expandedPaths = computed({
        get: () => expanded.value.flatMap(function (uid) { return (tree.value.paths.get(uid) ?? []); }),

        set(paths: string[]) {
            const otherSpaces = expanded.value.filter(function (uid) { return (!tree.value.paths.has(uid)); });

            expanded.value = [...otherSpaces, ...paths.flatMap(function (path) { return (tree.value.byPath.get(path)?.recordId ?? []); })];
        },
    });

    watch(
        function () { return (props.selectedFolder && tree.value.byPath.get(props.selectedFolder.uid)?.recordId); },
        function (uid) {
            if (!uid) return;

            const open = new Set(expanded.value);
            let path = tree.value.paths.get(uid)!;

            while (path.includes("/")) {
                const folder = tree.value.byPath.get(path);

                if (folder?.recordId && folder.children.length) {
                    open.add(folder.recordId);
                }

                path = path.slice(0, path.lastIndexOf("/"));
            }
            expanded.value = [...open];
        },
        {
            immediate: true,
        },
    );

    useFolderHover(
        function () {
            const uid = props.hoveredFolderUid;

            return uid && !expandedPaths.value.includes(uid) && tree.value.byPath.get(uid)?.children.length ? uid : null;
        },
        function (uid) { expandedPaths.value = [...expandedPaths.value, uid]; },
    );
    // endregion

    return {
        roots: computed(() => tree.value.roots),
        expandedPaths: expandedPaths,
    };
}
