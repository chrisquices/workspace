import { usePage } from "@inertiajs/vue3";
import { computed, toValue } from "vue";
import type { MaybeRefOrGetter } from "vue";
import type { UploadConfig } from "@/types/upload";

export function useUploadConstraints(allowedExtensions?: MaybeRefOrGetter<readonly string[]>) {
    const page = usePage<{ config: { upload: UploadConfig } }>();

    return computed(function () {
        const config = page.props.config.upload;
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
