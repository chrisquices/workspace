import { router } from '@inertiajs/svelte';
import { toast } from 'svelte-sonner';

import FileController from '@/actions/App/Http/Controllers/FileController';
import { csrfToken } from '@/lib/utils';

export async function downloadFile(fileUid: string) {
    fetch(FileController.download(fileUid).url, {
        method: 'GET'
    })
        .then((res) => {
            if (!res.ok) {
                toast.error('Failed to download item');
                return;
            }

            const contentDisposition = res.headers.get('Content-Disposition');
            const filenameMatch = contentDisposition?.match(/filename\*?=(?:UTF-8'')?["']?([^"';\n]+)["']?/i);
            const filename = filenameMatch?.[1] ?? 'download';

            return res.blob().then((blob) => {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
            });
        });
}

export async function updateFileThumb(
    fileUid: string,
    newThumbFile: File
): Promise<boolean> {
    if (!newThumbFile.type.startsWith('image/')) {
        toast.error('Please select an image file');
        return false;
    }

    const formData = new FormData();
    formData.append('fileUid', fileUid);
    formData.append('newThumbFile', newThumbFile);

    return new Promise((resolve) => {
        router.post(FileController.updateThumb(), formData, {
            preserveState: true,
            preserveScroll: true,
            onStart: () => {
            },
            onSuccess: () => {
                toast.success('Thumb updated successfully');
                resolve(true);
            },
            onError: () => {
                toast.error('Failed to update thumb');
                resolve(false);
            },
            onFinish: () => {
            }
        });
    });
}

export async function deleteFileThumb(fileUid: string): Promise<boolean> {
    return new Promise((resolve) => {
        router.post(
            FileController.deleteThumb(),
            {
                fileUid: fileUid
            },
            {
                preserveState: true,
                preserveScroll: true,
                onStart: () => {
                },
                onSuccess: () => {
                    toast.success('Thumbnail deleted successfully');
                    resolve(true);
                },
                onError: () => {
                    toast.error('Failed to delete thumbnail');
                    resolve(false);
                },
                onFinish: () => {
                }
            }
        );
    });
}
