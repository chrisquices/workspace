import { inject, provide, reactive, type InjectionKey } from "vue";
import { toast } from "@/components/primitives/toast";
import type { SpaceItem } from "@/pages/Spaces/space-browser";
import { editFolder, type FolderCommand } from "../../bridge";

function parts(path: string) {
    return path ? path.split("/") : [];
}

function reason(error: unknown) {
    return error instanceof Error ? error.message : String(error);
}

export const files = reactive({
    processing: false,
    downloading: false,
    generating: new Set<string>(),
    hashing: new Set<string>(),
    error: "",
    clipboard: [] as string[],
    transferred: new Set<string>(),
    prompt: null as null | { action: "create" | "rename"; path: string; title: string; name: string; suffix: string },
    trash: [] as string[],

    create(parent: string) {
        if (files.processing) return;
        const title = !parent ? "New Space" : parent.includes("/") ? "New Folder" : "New Collection";
        files.error = "";
        files.prompt = { action: "create", path: parent, title, name: "", suffix: "" };
    },

    rename(path: string, type: SpaceItem["type"] = "folder") {
        if (files.processing) return;
        files.error = "";
        const components = parts(path);
        const name = components.at(-1)!;
        const extensionStart = type === "folder" ? -1 : name.lastIndexOf(".");
        const suffix = extensionStart === -1 ? "" : name.slice(extensionStart);
        const title = components.length === 2 ? "Rename Collection" : "Rename";
        files.prompt = { action: "rename", path, title, name: name.slice(0, name.length - suffix.length), suffix };
    },

    async save() {
        if (!files.prompt?.name.trim() || files.processing) return;
        const { action, path, name, suffix } = files.prompt;
        const command = { action, path: parts(path), name: action === "create" ? name.trim() : name + suffix };
        if (await perform([command])) {
            files.prompt = null;
            return command;
        }
    },

    async analyze(action: "generate" | "hash", uid?: string) {
        const pending = action === "hash" ? files.hashing : files.generating;
        if (!uid || pending.has(uid)) return;
        pending.add(uid);
        try {
            await window.webkit.messageHandlers.fileTags.postMessage({ action, uid });
            toast.success(action === "hash" ? "Hash saved" : "Tags generated");
        } catch (error) {
            toast.error(reason(error));
        } finally {
            pending.delete(uid);
        }
    },

    async openTrash() {
        try {
            await window.webkit.messageHandlers.openTrash.postMessage(null);
        } catch (error) {
            files.error = reason(error);
        }
    },

    confirmTrash(paths: string[]) {
        if (files.processing) return;
        files.error = "";
        files.trash = paths;
    },

    async sendToTrash() {
        if (files.processing) return;
        const targets = files.trash;
        await perform(targets.map(path => ({ action: "trash", path: parts(path) })));
        files.trash = [];
    },

    copy(paths: string[]) {
        if (files.processing) return;
        files.error = "";
        files.clipboard = [...paths];
    },

    async transfer(destination: string, action: "copy" | "move") {
        if (files.processing || !files.clipboard.length) return;
        const targets = [...files.clipboard];
        const completed = await perform(targets.map(path => ({
            action, path: parts(path), destination: parts(destination),
        })));
        if (completed) files.clipboard = [];
    },
});

let transferTimer: number | undefined;

async function perform(commands: FolderCommand[]): Promise<boolean> {
    files.processing = true;
    files.error = "";
    let completed = 0;
    const transferred = new Set<string>();
    try {
        for (const command of commands) {
            const result = await editFolder(command);
            if ((command.action === "move" || command.action === "copy") && typeof result === "string") {
                transferred.add([...command.destination, result].join("/"));
            }
            completed++;
            if (command.action !== "create") {
                const source = command.path.join("/");
                files.clipboard = files.clipboard.filter(path => path !== source && !path.startsWith(source + "/"));
            }
        }
        return true;
    } catch (error) {
        const failed = commands[completed];
        const item = failed.action === "create" ? failed.name : failed.path.at(-1);
        const progress = commands.length > 1 ? completed + " of " + commands.length + " completed. " : "";
        files.error = progress + (item ? "“" + item + "” — " : "") + reason(error);
        return false;
    } finally {
        files.processing = false;
        if (transferred.size) {
            files.transferred = transferred;
            window.clearTimeout(transferTimer);
            transferTimer = window.setTimeout(() => files.transferred.clear(), 350);
        }
        window.dispatchEvent(new Event("paragon-folder-change"));
    }
}

function spaceActions(space: string, location: () => string) {
    const absolute = (uid: string) => uid ? space + "/" + uid : space;

    function restriction(uid: string, move: boolean, sources = files.clipboard) {
        const destination = absolute(uid);
        for (const source of sources) {
            if (destination === source || destination.startsWith(source + "/")) {
                return "Choose a destination outside the copied folder.";
            }
            const parent = source.slice(0, source.lastIndexOf("/"));
            if (!parent.includes("/") && uid) return "Choose a space for this collection.";
            if (parent.includes("/") && !uid) return "Choose a collection or folder for these items.";
            if (move && parent === destination) return "Already in this folder.";
        }
        return "";
    }

    const actions = reactive({
        get count() { return files.clipboard.length; },
        wasTransferred(uid: string) { return files.transferred.has(absolute(uid)); },
        get processing() { return files.processing; },
        get restriction() { return restriction(location(), true); },
        get canPasteHere() { return !!files.clipboard.length && !files.processing && !restriction(location(), false); },
        get canMoveHere() { return !!files.clipboard.length && !files.processing && !restriction(location(), true); },
        canPasteInto(uid: string): boolean {
            return !!files.clipboard.length && !files.processing && !restriction(uid, false);
        },
        canMoveItems(uids: string[], destination: string): boolean {
            return !files.processing && !!uids.length && !restriction(destination, true, uids.map(absolute));
        },
        async moveItems(uids: string[], destination: string) {
            if (!actions.canMoveItems(uids, destination)) return;
            await perform(uids.map(uid => ({
                action: "move", path: parts(absolute(uid)), destination: parts(absolute(destination)),
            })));
        },
        async download(uids: string[]) {
            if (files.downloading || !uids.length) return;
            files.error = "";
            files.downloading = true;
            try {
                await window.webkit.messageHandlers.download.postMessage(uids.map(uid => parts(absolute(uid))));
            } catch (error) {
                files.error = reason(error);
            } finally {
                files.downloading = false;
            }
        },
        create(uid = location()) { files.create(absolute(uid)); },
        rename(uid: string, type?: SpaceItem["type"]) { files.rename(absolute(uid), type); },
        remove(uids: string[]) { files.confirmTrash(uids.map(absolute)); },
        copy(uids: string[]) { files.copy(uids.map(absolute)); },
        clear() { files.copy([]); },
        pasteHere() { return files.transfer(absolute(location()), "copy"); },
        moveHere() { return files.transfer(absolute(location()), "move"); },
        pasteInto(uid: string) { return files.transfer(absolute(uid), "copy"); },
    });
    return actions;
}

export type SpaceActions = ReturnType<typeof spaceActions>;
const spaceKey: InjectionKey<SpaceActions> = Symbol("Space actions");

export function provideSpaceActions(space: string, location: () => string) {
    const actions = spaceActions(space, location);
    provide(spaceKey, actions);
    return actions;
}

export function useSpaceActions() {
    const actions = inject(spaceKey);
    if (!actions) throw new Error("Missing space actions.");
    return actions;
}
