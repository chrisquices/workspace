
/// <reference lib="dom.asynciterable" />

import type { UploadEntry, UploadFileConfig, UploadHandle, UploadInput, UploadRejection } from "#headless/upload/types.js";
import { isDSStore } from "#headless/core/index.js";

type RejectionId = "invalid-path" | "unsupported-type" | "excluded-type" | "file-too-small" | "file-too-large" | "read-failed" | "path-conflict";
export type EntryRejection = UploadRejection & { readonly error: { readonly id: RejectionId } };

export interface UploadCandidate {
    entry: UploadEntry
    size: number
    type: string
}

interface UploadCollection {
    entries: UploadEntry[]
    rejected: EntryRejection[]
}

const backslashMessage = "File or folder names can't contain a backslash (\\).";

/** Capture all caller-owned values before mutating the queue. */
function collectEntries(input: UploadInput | readonly UploadInput[]): UploadCandidate[] {
    const values = Array.isArray(input) ? Array.from(input) : [input];

    return values
        .map(function (value): UploadCandidate {
            if (typeof File !== "undefined" && value instanceof File) {
                return readFileEntry(value, value.webkitRelativePath || value.name);
            }

            if (!value || typeof value !== "object") {
                throw new TypeError(`Upload inputs must be Files or file/directory entries.`);
            }

            const kind = value.kind;
            const path = value.path;

            if (typeof path !== "string") {
                throw new TypeError(`Every upload entry must have a relative path.`);
            }

            if (kind === "directory") {
                return {
                    entry: Object.freeze({
                        kind: kind,
                        path: path,
                    }),
                    size: 0,
                    type: "",
                };
            }

            const file = value.file;

            if (kind !== "file" || typeof File === "undefined" || !(file instanceof File)) {
                throw new TypeError(`A file entry must contain a File; directory entries must use kind: directory.`);
            }

            return readFileEntry(file, path);
        })
        .filter(function (candidate) {
            return candidate.entry.kind !== "file" || (!isDSStore(candidate.entry.file.name) && !isDSStore(candidate.entry.path
                .split("/")
                .at(-1)!,
            ));
        });
}

function readFileEntry(file: File, path: unknown): UploadCandidate {
    const size = file.size;
    const type = file.type;

    if (typeof path !== "string" || typeof type !== "string" || !Number.isSafeInteger(size) || size < 0) {
        throw new TypeError(`Files must expose a string path and MIME type, and a nonnegative safe integer size.`);
    }

    return {
        entry: Object.freeze({
            kind: "file",
            path: path,
            file: file,
        }),
        size: size,
        type: type,
    };
}

export function isRelativePath(path: string): boolean {
    return path.length > 0 && !/^[a-z]:/iu.test(path) && !/[\\\u0000-\u001f\u007f]/u.test(path)
        && path
            .split("/")
            .every(function (part) { return part.length > 0 && part !== "." && part !== ".."; });
}

function getParentPaths(path: string): string[] {
    const parts = path.split("/");

    return parts
        .slice(0, -1)
        .map(function (_part, index) {
            return parts
                .slice(0, index + 1)
                .join("/");
        });
}

export function rejectEntry(path: string, entry: UploadEntry | null, id: RejectionId, message: string, cause?: unknown): EntryRejection {
    return Object.freeze({
        path: path,
        entry: entry,
        error: Object.freeze({
            id: id,
            message: message,
            metadata: Object.freeze({
                path: path,
                entry: entry ?? undefined,
                cause: cause,
            }),
        }),
    });
}

export function validateCandidate(candidate: UploadCandidate, config: UploadFileConfig): EntryRejection | undefined {
    const entry = candidate.entry;

    if (!isRelativePath(entry.path)) {
        const message = entry.path.includes("\\")
            ? backslashMessage
            : "Upload paths must be relative and cannot contain empty, dot, or parent segments, backslashes, or control characters.";

        return rejectEntry(entry.path, entry, "invalid-path", message);
    }

    if (entry.kind === "directory") return;

    if (config.accept?.length && !config.accept.some(function (pattern) { return isMatch(candidate, pattern); })) {
        return rejectEntry(entry.path, entry, "unsupported-type", "This file does not match the accepted file types.");
    }

    if (config.exclude?.some(function (pattern) { return isMatch(candidate, pattern); })) {
        return rejectEntry(entry.path, entry, "excluded-type", "This file matches an excluded file type.");
    }

    if (config.minSize !== undefined && candidate.size < config.minSize) {
        return rejectEntry(entry.path, entry, "file-too-small", `This file is smaller than ${config.minSize} bytes.`);
    }

    if (config.maxSize !== undefined && candidate.size > config.maxSize) {
        return rejectEntry(entry.path, entry, "file-too-large", `This file is larger than ${config.maxSize} bytes.`);
    }
}

function isMatch(candidate: UploadCandidate, pattern: string): boolean {
    const value = pattern.toLowerCase();

    if (value.startsWith(".")) {
        return candidate.entry.path
            .split("/")
            .at(-1)!
            .toLowerCase()
            .endsWith(value);
    }

    if (value === "*/*") return true;

    const type = candidate.type.toLowerCase();

    return value.endsWith("/*") ? type.startsWith(value.slice(0, -1)) : type === value;
}

/** Enumerate native handles, recording directories before their children, including empty ones. */
export async function collectHandles(input: UploadHandle | readonly UploadHandle[], isCurrent: () => boolean): Promise<UploadCollection> {
    const handles: UploadHandle[] = Array.isArray(input) ? Array.from(input) : [input as UploadHandle];

    for (const handle of handles) {
        if (!handle || typeof handle !== "object" || !["file", "directory"].includes(handle.kind) || typeof handle.name !== "string") {
            throw new TypeError(`addHandles requires native file or directory handles.`);
        }
    }

    const collection: UploadCollection = {
        entries: [],
        rejected: [],
    };

    async function collectHandle(handle: UploadHandle, parent: string): Promise<void> {
        if (!isCurrent()) return;

        let path = parent;

        try {
            const name = handle.name;
            const kind = handle.kind;

            path = parent ? `${parent}/${name}` : name;

            if (typeof name !== "string" || name.includes("/") || !isRelativePath(path)) {
                const message = typeof name === "string" && name.includes("\\") ? backslashMessage : "A selected entry has an invalid name or path.";

                collection.rejected.push(rejectEntry(path, null, "invalid-path", message));

                return;
            }

            if (kind === "file" && isDSStore(name)) return;

            if (kind === "file") {
                const file = await (handle as FileSystemFileHandle).getFile();

                if (isCurrent()) {
                    collection.entries.push({
                        kind: "file",
                        path: path,
                        file: file,
                    });
                }
            } else if (kind === "directory") {
                collection.entries.push({
                    kind: "directory",
                    path: path,
                });

                for await (const child of (handle as FileSystemDirectoryHandle).values()) {
                    if (!isCurrent()) return;

                    await collectHandle(child as UploadHandle, path);
                }
            } else {
                collection.rejected.push(rejectEntry(path, null, "read-failed", "The selected entry is neither a file nor a directory."));
            }
        } catch (cause) {
            if (isCurrent()) {
                collection.rejected.push(rejectEntry(path, null, "read-failed", "The selected entry could not be read.", cause));
            }
        }
    }

    for (const handle of handles) {
        if (!isCurrent()) break;

        await collectHandle(handle, "");
    }

    return collection;
}

export { collectEntries as captureEntries, getParentPaths as parentPaths };
