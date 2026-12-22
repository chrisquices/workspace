import { computed, toValue } from "vue";
import type { MaybeRefOrGetter } from "vue";
import type { UploadConfig } from "@/types/upload";

export const supportedFileFormats = {
    image: ["jpg", "jpeg", "png", "webp", "avif", "gif"],
    video: ["mp4", "mov"],
    audio: ["mp3", "wav", "ogg"],
    documents: ["pdf"],
};

const labels = { image: "Images", video: "Videos", audio: "Audio", documents: "Documents" };

export const supportedFileTypeGroups = Object.entries(supportedFileFormats).map(([type, extensions]) => ({
    type,
    label: labels[type as keyof typeof labels],
    formats: extensions.map(extension => ({ key: "extension:" + extension, label: extension.toUpperCase() })),
}));

const config: UploadConfig = {
    extensions: Object.values(supportedFileFormats).flat(),
    maxSize: 512 * 1024 * 1024,
    maxFiles: 1000,
};

export function useUploadConstraints(allowedExtensions?: MaybeRefOrGetter<readonly string[]>) {
    return computed(function () {
        const allowed = toValue(allowedExtensions) ?? [];
        const extensions = config.extensions.filter(function (extension) {
            return !allowed.length || allowed.includes(extension);
        });
        const accept = extensions.map(function (extension) {
            return `.${extension}`;
        });

        return {
            accept: accept.length ? accept : undefined,
            limits: {
                maxSize: config.maxSize,
                maxFiles: config.maxFiles,
            },
        };
    });
}
