import {usePage} from '@inertiajs/vue3';
import {computed} from 'vue';
import type {UploadConfig} from '@/types/upload';

export function useUploadConstraints() {
    const page = usePage<{config: {upload: UploadConfig}}>();

    return computed(function () {
        const config = page.props.config.upload;
        const accept = config.extensions.map(function (extension) {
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
