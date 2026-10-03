interface ExternalDropCallbacks {
    onDragEnter?: () => void;
    onDragLeave?: () => void;
    onDrop?: (files: File[]) => void;
}

export function externalDrop(
    _node: HTMLElement,
    callbacks: ExternalDropCallbacks = {},
) {
    let dragDepth = 0;

    function isExternalDrag(e: DragEvent): boolean {
        // External drags from OS have 'Files' type
        return e.dataTransfer?.types.includes('Files') ?? false;
    }

    async function processDataTransferItems(
        items: DataTransferItemList,
    ): Promise<File[]> {
        const files: File[] = [];

        async function traverseDirectory(
            entry: FileSystemEntry,
            path = '',
        ): Promise<void> {
            if (entry.isFile) {
                const fileEntry = entry as FileSystemFileEntry;
                const file = await new Promise<File>((resolve, reject) => {
                    fileEntry.file(resolve, reject);
                });

                // Preserve folder structure in file path
                Object.defineProperty(file, 'webkitRelativePath', {
                    value: path + file.name,
                    writable: false,
                });

                files.push(file);
            } else if (entry.isDirectory) {
                const dirEntry = entry as FileSystemDirectoryEntry;
                const reader = dirEntry.createReader();

                // NEW: Read in batches until empty
                let allEntries: FileSystemEntry[] = [];
                let batch: FileSystemEntry[];

                do {
                    batch = await new Promise<FileSystemEntry[]>(
                        (resolve, reject) => {
                            reader.readEntries(resolve, reject);
                        },
                    );
                    allEntries = allEntries.concat(batch);
                } while (batch.length > 0);

                // Process all entries
                for (const childEntry of allEntries) {
                    await traverseDirectory(
                        childEntry,
                        path + dirEntry.name + '/',
                    );
                }
            }
        }

        // Process all items
        const promises: Promise<void>[] = [];

        for (let i = 0; i < items.length; i++) {
            const item = items[i];

            if (item.kind === 'file') {
                const entry = item.webkitGetAsEntry();

                if (entry) {
                    promises.push(traverseDirectory(entry));
                } else {
                    // Fallback for browsers without webkitGetAsEntry
                    const file = item.getAsFile();

                    if (file) {
                        files.push(file);
                    }
                }
            }
        }

        await Promise.all(promises);

        return files;
    }

    function handleDragEnter(e: DragEvent) {
        if (!isExternalDrag(e)) {
            return;
        }

        dragDepth++;

        if (dragDepth === 1) {
            callbacks.onDragEnter?.();
        }
    }

    function handleDragLeave(e: DragEvent) {
        if (!isExternalDrag(e)) {
            return;
        }

        dragDepth--;

        if (dragDepth === 0) {
            callbacks.onDragLeave?.();
        }
    }

    function handleDragOver(e: DragEvent) {
        if (!isExternalDrag(e)) {
            return;
        }

        e.preventDefault();
        e.stopPropagation();

        if (e.dataTransfer) {
            e.dataTransfer.dropEffect = 'copy';
        }
    }

    async function handleDrop(e: DragEvent) {
        if (!isExternalDrag(e)) {
            return;
        }

        e.preventDefault();
        e.stopPropagation();

        dragDepth = 0;
        callbacks.onDragLeave?.();

        if (!e.dataTransfer) {
            return;
        }

        const files = await processDataTransferItems(e.dataTransfer.items);

        if (files.length > 0) {
            callbacks.onDrop?.(files);
        }
    }

    // Attach listeners to window for global detection
    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('drop', handleDrop);

    return {
        destroy() {
            window.removeEventListener('dragenter', handleDragEnter);
            window.removeEventListener('dragleave', handleDragLeave);
            window.removeEventListener('dragover', handleDragOver);
            window.removeEventListener('drop', handleDrop);
        },
    };
}
