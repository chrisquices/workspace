import FileController from "@/actions/App/Http/Controllers/FileController";
import type { SpaceFolder, SpaceItem, SpaceNavigationProps } from "@/types/space";
import { computed, onBeforeUnmount, reactive, shallowRef, watch } from "vue";
import { usePage } from "@inertiajs/vue3";
import { toast } from "workspace-packages/ui/toast";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";

const clipboardContents = shallowRef<{
    userId: number
    spaceUid: string
    uids: ReadonlySet<string>
} | null>(null);

export function useParagonClipboard() {
    const page = usePage<Pick<SpaceNavigationProps, "selectedSpace" | "selectedCollection" | "selectedFolder" | "isTrash">>();
    const form = useInertiaHelperForm({
        config: { openable: false, minimumLoading: false },
        form: {
            uids: [] as string[],
            sourceSpaceUid: "",
            destinationSpaceUid: "",
            destinationCollectionUid: "",
            destinationFolderUid: null as string | null,
        },
    });

    watch(
        () => page.props.auth.user?.id ?? null,
        userId => {
            if (clipboardContents.value && clipboardContents.value.userId !== userId) {
                form.cancel();
                clipboardContents.value = null;
            }
        },
        { immediate: true, flush: "sync" },
    );
    onBeforeUnmount(() => form.cancel());

    const currentFolderUid = computed(() => page.props.selectedFolder?.uid ?? null);
    const canCopy = computed(() => !form.processing && !!page.props.auth.user && !!page.props.selectedSpace);
    const showPasteActions = computed(() => !!clipboardContents.value && !!page.props.selectedCollection && !page.props.isTrash);

    function canPasteInto(folderUid: string | null): boolean {
        const contents = clipboardContents.value;
        const space = page.props.selectedSpace;

        if (!contents || !showPasteActions.value || !space || form.processing) return false;
        if (folderUid === null || contents.spaceUid !== space.uid) return true;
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
        if (!contents || !selectedSpace || !selectedCollection || !showPasteActions.value || form.processing) return;
        if (!canPasteInto(folderUid)) {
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
            onSuccess() {
                if (clipboardContents.value !== contents) return;
                clipboardContents.value = null;
                const count = contents.uids.size;
                toast.success(`${operation === "move" ? "Moved" : "Copied"} ${count} ${count === 1 ? "item" : "items"} successfully`);
            },
            onError: toastFirstValidationError,
        });
    }

    return reactive({
        canCopy,
        showPasteActions,
        canPasteInto,
        canPasteHere: computed(() => canPasteInto(currentFolderUid.value)),
        count: computed(() => clipboardContents.value?.uids.size ?? 0),
        processing: computed(() => form.processing),

        copy(uids: string[]): boolean {
            const { auth, selectedSpace } = page.props;
            if (!canCopy.value || !auth.user || !selectedSpace || !uids.length) return false;
            clipboardContents.value = { userId: auth.user.id, spaceUid: selectedSpace.uid, uids: new Set(uids) };
            return true;
        },
        clear(): void {
            if (!form.processing) clipboardContents.value = null;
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

export function getFolderPath(folders: SpaceFolder[], uid: string | null): SpaceFolder[] {
    if (uid === null) return [];

    for (const folder of folders) {
        if (folder.uid === uid) return [folder];

        const path = getFolderPath(folder.children, uid);

        if (path.length) return [folder, ...path];
    }

    return [];
}

export function download(target: { uid: string, type?: SpaceItem["type"] } | string[]): void {
    if (Array.isArray(target) || target.type === "folder") {
        const uids = Array.isArray(target) ? target : [target.uid];
        if (!uids.length) return;

        window.location.assign(FileController.downloadMultiple.url({ query: { uids } }));
        return;
    }

    const link = document.createElement("a");
    link.href = FileController.show.url(target.uid);
    link.download = "";
    link.click();
}
