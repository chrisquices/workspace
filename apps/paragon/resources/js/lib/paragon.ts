import FileController from "@/actions/App/Http/Controllers/FileController";
import type { DownloadFormat, Space, SpaceCollection, SpaceFolder } from "@/types/space";
import { computed, onBeforeUnmount, reactive, watch } from "vue";
import { usePage } from "@inertiajs/vue3";
import { toast } from "workspace-packages/ui/toast";
import { toastFirstValidationError, useInertiaHelperForm } from "workspace-packages/inertia-helper";

const clipboardContents = reactive({
    userId: null as number | null,
    uids: [] as string[],
    spaceUid: null as string | null,
});

export function useParagonClipboard() {
    const page = usePage<{ selectedSpace?: Space, selectedCollection?: SpaceCollection | null }>();
    const newFiles = useInertiaHelperForm({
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

            handleSubmit(): void {
                if (this.processing) return;

                this.submit();
            },

            submit(): void {
                const count = this.uids.length;

                this.post(FileController.copy.url(), {
                    invalidateCacheTags: ["space"],
                    only: ["items", "selectedSpace", "selectedCollection"],
                    preserveScroll: true,
                    preserveState: true,

                    onSuccess: function () {
                        clipboardContents.uids = [];

                        toast.success(`Copied ${count} ${count === 1 ? "item" : "items"} successfully`);
                    },

                    onError: function (errors) {
                        toastFirstValidationError(errors);
                    },
                });
            },
        },
    });
    const moveFiles = useInertiaHelperForm({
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

            handleSubmit(): void {
                if (this.processing) return;

                this.submit();
            },

            submit(): void {
                const count = this.uids.length;

                this.patch(FileController.move.url(), {
                    invalidateCacheTags: ["space"],
                    only: ["items", "selectedSpace", "selectedCollection"],
                    preserveScroll: true,
                    preserveState: true,

                    onSuccess: function () {
                        clipboardContents.uids = [];

                        toast.success(`Moved ${count} ${count === 1 ? "item" : "items"} successfully`);
                    },

                    onError: function (errors) {
                        toastFirstValidationError(errors);
                    },
                });
            },
        },
    });

    watch(
        function () {
            return page.props.auth.user?.id ?? null;
        },
        function (userId) {
            if (clipboardContents.userId === userId) return;

            newFiles.cancel();
            moveFiles.cancel();

            clipboardContents.uids = [];
            clipboardContents.userId = userId;
            clipboardContents.spaceUid = null;
        },
        {
            immediate: true,
            flush: "sync",
        },
    );

    onBeforeUnmount(function () {
        newFiles.cancel();
        moveFiles.cancel();
    });

    const canPaste = computed(() => !newFiles.processing && !moveFiles.processing && clipboardContents.uids.length > 0
        && !!clipboardContents.spaceUid && !!page.props.selectedSpace && !!page.props.selectedCollection && !page.props.isTrash);

    const copiedUids = computed(() => new Set(clipboardContents.uids));

    function canPasteInto(folderUid: string | null): boolean {
        return canPaste.value && (folderUid === null || !copiedUids.value.has(folderUid));
    }

    return reactive({
        canPasteInto,
        count: computed(function () { return clipboardContents.uids.length; }),
        processing: computed(function () { return newFiles.processing || moveFiles.processing; }),

        copy(uids: string[]): void {
            if (newFiles.processing || moveFiles.processing || !clipboardContents.userId || !page.props.selectedSpace || !uids.length) {
                return;
            }

            clipboardContents.uids = Array.from(new Set(uids));
            clipboardContents.spaceUid = page.props.selectedSpace.uid;
        },

        clear(): void {
            if (newFiles.processing || moveFiles.processing) {
                return;
            }

            clipboardContents.uids = [];
        },

        paste(destinationFolderUid: string | null, move: boolean = false): void {
            const { selectedSpace, selectedCollection } = page.props;
            if (!canPaste.value || !clipboardContents.spaceUid || !selectedSpace || !selectedCollection) {
                return;
            }

            if (!canPasteInto(destinationFolderUid)) {
                toast.error("Choose a destination outside the copied folders.");

                return;
            }

            const form = move ? moveFiles : newFiles;

            form.uids = clipboardContents.uids.slice();
            form.sourceSpaceUid = clipboardContents.spaceUid;
            form.destinationSpaceUid = selectedSpace.uid;
            form.destinationCollectionUid = selectedCollection.uid;
            form.destinationFolderUid = destinationFolderUid;

            form.handleSubmit();
        },
    });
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

export function downloadFile(uid: string, format: DownloadFormat): void {
    window.location.assign(FileController.download.url(uid, {
        query: {
            format: format,
        },
    }));
}

export function downloadFiles(uids: string[]): void {
    if (!uids.length) return;

    window.location.assign(FileController.downloadMultiple.url({
        query: {
            uids: uids,
        },
    }));
}
