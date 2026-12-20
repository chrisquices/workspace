export interface FolderEntry {
    name: string;
    kind: "space" | "collection" | "folder" | "file";
}

export type FolderCommand =
    | { action: "create" | "rename"; path: string[]; name: string }
    | { action: "copy" | "move"; path: string[]; destination: string[] }
    | { action: "trash"; path: string[] };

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
