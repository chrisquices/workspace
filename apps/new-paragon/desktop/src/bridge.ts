export interface FolderEntry {
    name: string;
    size?: string;
    createdAt?: string;
    kind: "space" | "collection" | "folder" | "file";
}

export type FolderCommand =
    | { action: "create" | "rename"; path: string[]; name: string }
    | { action: "copy" | "move"; path: string[]; destination: string[] }
    | { action: "trash"; path: string[] }
    | { action: "upload"; path: string[]; name: string; upload: { id: string; offset: number; total: number; data: string } }
    | { action: "cancelUpload"; path: string[]; name: string };

declare global {
    interface Window {
        webkit: {
            messageHandlers: {
                editFolder: { postMessage(command: FolderCommand): Promise<boolean> };
                listFolder: { postMessage(path: string[]): Promise<{ path: string[]; entries: FolderEntry[] }> };
            };
        };
    }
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
            await editFolder({ action: "upload", path, name: file.name, upload: { id, offset, total: file.size, data } });
            offset += chunk.size;
            progress(offset);
        } while (offset < file.size);
    } catch (error) {
        await editFolder({ action: "cancelUpload", path: [], name: id });
        throw error;
    }
}
