import type { FolderCommand, LibraryEdit } from "@/types/bridge";

export async function editLibrary(edit: LibraryEdit) {
    await window.webkit.messageHandlers.editLibrary.postMessage(edit);
}

export function folderTree(spaceUid: string) {
    return window.webkit.messageHandlers.folderTree.postMessage(spaceUid);
}

export function listFolder(path: string[]) {
    return window.webkit.messageHandlers.listFolder.postMessage([...path]);
}

export async function editFolder(command: FolderCommand) {
    await window.webkit.messageHandlers.editFolder.postMessage(command);
}

export async function uploadFile(path: string[], file: File, id: string, signal: AbortSignal, progress: (loaded: number) => void) {
    let offset = 0;

    try {
        do {
            signal.throwIfAborted();

            const chunk = file.slice(offset, offset + 1024 * 1024);
            const data = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();

                reader.onload = () => resolve(String(reader.result).split(",")[1]);
                reader.onerror = () => reject(reader.error);

                reader.readAsDataURL(chunk);
            });

            signal.throwIfAborted();
            await editFolder({
                action: "upload",
                path: path,
                name: file.name,
                upload: {
                    id: id,
                    offset: offset,
                    total: file.size,
                    data: data,
                },
            });

            offset += chunk.size;

            progress(offset);
        } while (offset < file.size);
    } catch (error) {
        await editFolder({
            action: "cancelUpload",
            path: [],
            name: id,
        });

        throw error;
    }
}
