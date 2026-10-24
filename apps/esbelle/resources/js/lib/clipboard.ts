export function canCopyImageToClipboard(): boolean {
    return typeof navigator !== 'undefined'
        && typeof navigator.clipboard?.write === 'function'
        && typeof ClipboardItem !== 'undefined';
}

async function loadClipboardImage(url: string): Promise<Blob> {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error('Unable to download the image.');
    }

    const blob = await response.blob();

    if (blob.type === 'image/png') {
        return blob;
    }

    const image = await createImageBitmap(blob);

    try {
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const context = canvas.getContext('2d');

        if (!context) {
            throw new Error('Unable to convert the image.');
        }

        context.drawImage(image, 0, 0);

        return await new Promise<Blob>(function (resolve, reject) {
            canvas.toBlob(function (convertedImage) {
                if (convertedImage) {
                    resolve(convertedImage);
                } else {
                    reject(new Error('Unable to convert the image.'));
                }
            }, 'image/png');
        });
    } finally {
        image.close();
    }
}

export async function copyImageToClipboard(url: string): Promise<void> {
    if (!canCopyImageToClipboard()) {
        throw new Error('Image copying is unavailable.');
    }

    await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': loadClipboardImage(url) }),
    ]);
}
