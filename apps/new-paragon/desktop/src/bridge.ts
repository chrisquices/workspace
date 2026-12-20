export interface FolderEntry {
    name: string;
    kind: "space" | "collection" | "folder" | "file";
}

declare global {
    interface Window {
        webkit: {
            messageHandlers: {
                listFolder: { postMessage(path: string[]): Promise<{ path: string[]; entries: FolderEntry[] }> };
            };
        };
    }
}

export function listFolder(path: string[]) {
    return window.webkit.messageHandlers.listFolder.postMessage([...path]);
}
