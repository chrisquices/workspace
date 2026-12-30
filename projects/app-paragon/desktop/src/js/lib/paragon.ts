import FileController from "@/actions/App/Http/Controllers/FileController";
import type { Space, SpaceFolder, SpaceFolderNode, SpaceItem, SpaceNavigationProps } from "@/types/space";
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from "vue";
import { Folder, FolderOpen, icons, Layers } from "@lucide/vue";
import { usePage } from "@inertiajs/vue3";
import { toast } from "@/components/primitives/toast";
import { toastFirstValidationError, useInertiaHelperForm } from "#js/lib/inertia-helper/index.ts";

const clipboardContents = shallowRef<{
    userId: number
    spaceUid: string
    sourceTarget: string
    uids: ReadonlySet<string>
} | null>(null);

export function useParagonClipboard() {
    const page = usePage<Pick<SpaceNavigationProps, "selectedSpace" | "selectedCollection" | "selectedFolder" | "isTrash">>();
    const form = useInertiaHelperForm({
        config: {
            openable: false,
            minimumLoading: false,
        },
        form: {
            uids: [] as string[],
            sourceSpaceUid: "",
            destinationSpaceUid: "",
            destinationCollectionUid: "",
            destinationFolderUid: null as string | null,
        },
    });

    watch(
        function () { return (page.props.auth.user?.id ?? null); },
        function (userId) {
            if (clipboardContents.value && clipboardContents.value.userId !== userId) {
                form.cancel();

                clipboardContents.value = null;
            }
        },
        {
            immediate: true,
            flush: "sync",
        },
    );
    onBeforeUnmount(function () { return (form.cancel()); });

    const currentFolderUid = computed(() => page.props.selectedFolder?.uid ?? null);
    const currentTarget = computed(() => {
        const collection = page.props.selectedCollection;

        return currentFolderUid.value ?? (collection ? `co-${collection.uid}` : null);
    });
    const canCopy = computed(() => !form.processing && !!page.props.auth.user && !!page.props.selectedSpace);
    const showPasteActions = computed(() => !!clipboardContents.value && !!page.props.selectedCollection && !page.props.isTrash);
    const canPasteHere = computed(() => canPasteInto(currentFolderUid.value));
    const canMoveHere = computed(() => {
        const contents = clipboardContents.value;

        if (!contents || !canPasteHere.value) return false;

        return contents.spaceUid !== page.props.selectedSpace.uid || contents.sourceTarget !== currentTarget.value;
    });

    function canPasteInto(folderUid: string | null): boolean {
        const contents = clipboardContents.value;
        const space = page.props.selectedSpace;

        if (!contents || !showPasteActions.value || !space || form.processing) {
            return false;
        }

        if (folderUid === null || contents.spaceUid !== space.uid) {
            return true;
        }

        if (contents.uids.has(folderUid)) return false;

        return !space.collections.some(function (collection) {
            return getFolderPath(collection.folders, folderUid).some(function (folder) {
                return contents.uids.has(folder.uid);
            });
        });
    }

    function transfer(operation: "copy" | "move", folderUid: string | null): void {
        const contents = clipboardContents.value;
        const { selectedSpace, selectedCollection } = page.props;

        if (!contents || !selectedSpace || !selectedCollection || !showPasteActions.value || form.processing) {
            return;
        }

        if (operation === "move" && !canMoveHere.value) {
            return;
        }

        if (operation === "copy" && !canPasteInto(folderUid)) {
            toast.error("Choose a destination outside the copied folders.");

            return;
        }

        form.uids = Array.from(contents.uids);
        form.sourceSpaceUid = contents.spaceUid;
        form.destinationSpaceUid = selectedSpace.uid;
        form.destinationCollectionUid = selectedCollection.uid;
        form.destinationFolderUid = folderUid;
        const route = FileController[operation]();

        form.submit(route.method, route.url, {
            invalidateCacheTags: ["space"],
            only: ["items", "selectedSpace", "selectedCollection"],
            preserveScroll: true,
            preserveState: true,

            onSuccess({ flash }) {
                if (clipboardContents.value !== contents) {
                    return;
                }

                const count = flash.affectedItemUids?.length;

                if (count === 0) {
                    toast.info(operation === "move" ? "No items were moved." : "No items were copied.");

                    return;
                }

                clipboardContents.value = null;

                if (count !== undefined) {
                    toast.success(`${operation === "move" ? "Moved" : "Copied"} ${count} ${count === 1 ? "item" : "items"} successfully`);
                }
            },

            onError: toastFirstValidationError,
        });
    }

    return reactive({
        canCopy: canCopy,
        showPasteActions: showPasteActions,
        canPasteInto: canPasteInto,
        canPasteHere: canPasteHere,
        canMoveHere: canMoveHere,
        count: computed(() => clipboardContents.value?.uids.size ?? 0),
        processing: computed(() => form.processing),

        copy(uids: string[], sourceTarget = currentTarget.value): boolean {
            const { auth, selectedSpace } = page.props;

            if (!canCopy.value || !auth.user || !selectedSpace || !sourceTarget || !uids.length) {
                return false;
            }

            clipboardContents.value = {
                userId: auth.user.id,
                spaceUid: selectedSpace.uid,
                sourceTarget: sourceTarget,
                uids: new Set(uids),
            };
            return true;
        },

        clear(): void {
            if (!form.processing) {
                clipboardContents.value = null;
            }
        },

        pasteInto(folderUid: string | null): void {
            transfer("copy", folderUid);
        },

        pasteHere(): void {
            transfer("copy", currentFolderUid.value);
        },

        moveHere(): void {
            transfer("move", currentFolderUid.value);
        },
    });
}

export type ParagonClipboard = ReturnType<typeof useParagonClipboard>;

export function collectionIcon(name: string | null | undefined) {
    return icons[name as keyof typeof icons] ?? Layers;
}

export function getFolderPath(folders: SpaceFolder[], uid: string | null): SpaceFolder[] {
    if (uid === null) return [];

    for (const folder of folders) {
        if (folder.uid === uid) return [folder];

        const path = getFolderPath(folder.children, uid);

        if (path.length) return [folder, ...path];
    }

    return [];
}

export function useSpaceFolderTree(
    props: { selectedSpace: Space, selectedFolder: Pick<SpaceFolder, "uid"> | null },
    linkProps?: (folder: SpaceFolder) => SpaceFolderNode["linkProps"],
) {
    const expandedNodeUids = ref<string[]>([]);
    const rootFolders = computed(() => props.selectedSpace.collections.flatMap(function (collection) { return (collection.folders); }));
    const selectedFolderPath = computed(() => getFolderPath(rootFolders.value, props.selectedFolder?.uid ?? null));

    function nodes(folders: SpaceFolder[]): SpaceFolderNode[] {
        return folders.map(function (folder) {
            return (({
                id: folder.uid,
                label: folder.name,
                count: `(${folder.itemCount})`,
                linkProps: linkProps?.(folder),
                icon: Folder,
                activeIcon: FolderOpen,
                children: nodes(folder.children),
            }));
        });
    }

    watch(
        selectedFolderPath,
        function (path) {
            if (!path.length) return;

            const expanded = new Set(expandedNodeUids.value);

            for (const folder of path) {
                if (folder.children.length) {
                    expanded.add(folder.uid);
                }
            }

            expandedNodeUids.value = [...expanded];
        },
        {
            immediate: true,
        },
    );

    return {
        expandedNodeUids: expandedNodeUids,
        rootFolders: rootFolders,
        selectedFolderPath: selectedFolderPath,
        nodes: nodes,
    };
}

export const pendingDownloads = ref(0);

export async function download(target: { uid: string, type?: SpaceItem["type"] } | string[]): Promise<void> {
    const link = document.createElement("a");

    if (!Array.isArray(target) && target.type !== "folder") {
        link.href = FileController.show.url(target.uid);
        link.download = "";

        link.click();

        return;
    }

    const uids = Array.isArray(target) ? [...target] : [target.uid];

    if (!uids.length) return;

    pendingDownloads.value++;

    try {
        const { url, method } = FileController.downloadMultiple();
        const token = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/)?.[1];
        let parts = 1;
        let version: string | null = null;

        for (let part = 1; part <= parts; part++) {
            const response: Response = await fetch(url, {
                method: method,
                headers: {
                    'Accept': "application/json",
                    'Content-Type': "application/json",
                    'X-XSRF-TOKEN': token ? decodeURIComponent(token) : "",
                },
                body: JSON.stringify({
                    uids: uids,
                    part: part,
                    version: version,
                }),
            });

            if (response.status === 404 || response.status === 409) {
                toast.error(response.status === 404 ? "One or more selected files are no longer available." : "The selected files changed. Please restart the download.");

                return;
            }

            parts = Number(response.headers.get("X-Download-Parts"));
            version = response.headers.get("X-Download-Version");

            if (!response.ok || !Number.isSafeInteger(parts) || parts < part || !version) {
                throw new Error("Invalid download response.");
            }

            const contentType = response.headers.get("content-type");

            if (contentType?.includes("application/json")) {
                const { uid } = await response.json();

                link.href = FileController.show.url(uid);
                link.download = "";

                link.click();

                continue;
            }

            if (!contentType?.includes("application/zip")) {
                throw new Error("Invalid archive response.");
            }

            const archive = URL.createObjectURL(await response.blob());

            link.href = archive;
            link.download = parts === 1 ? "files.zip" : `files-${part}.zip`;

            link.click();
            window.setTimeout(function () { URL.revokeObjectURL(archive); }, 1000);
        }
    } catch {
        toast.error("Could not download the selected files. Please try again.");
    } finally {
        pendingDownloads.value--;
    }
}
