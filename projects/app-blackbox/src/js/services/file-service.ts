export function isImage(file: File): boolean {
    return file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|avif|svg|bmp|ico|apng|heic|heif|tiff?)$/i.test(file.name);
}

async function imageAsPng(file: File): Promise<Blob> {
    if (file.type === "image/png") {
        return file;
    }

    const url = URL.createObjectURL(file);

    try {
        const image = new Image();

        image.src = url;

        await image.decode();

        const canvas = document.createElement("canvas");

        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d");

        if (!context) {
            throw new Error("This image could not be copied. Drag the original file instead.");
        }

        context.drawImage(image, 0, 0);

        return await new Promise<Blob>(function (resolve, reject) {
            canvas.toBlob(
                function (blob) {
                    if (blob) {
                        resolve(blob);
                    } else {
                        reject(new Error("This image could not be copied. Drag the original file instead."));
                    }
                },
                "image/png",
            );
        });
    } finally {
        URL.revokeObjectURL(url);
    }
}

export async function copyFile(file: File): Promise<void> {
    if (!navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
        throw new Error("Clipboard access is unavailable. Drag the file into ChatGPT instead.");
    }

    if (isImage(file)) {

        // Supply a promise immediately so image decoding retains the user's copy gesture.
        await navigator.clipboard.write([
            new ClipboardItem({
                'image/png': imageAsPng(file),
            }),
        ]);

        return;
    }

    if (file.type.startsWith("text/") || /\.(txt|md|csv|json|ya?ml|log)$/i.test(file.name)) {
        await navigator.clipboard.write([
            new ClipboardItem({
                'text/plain': file
                    .text()
                    .then(function (text) {
                        return (new Blob([text], {
                            type: "text/plain",
                        }));
                    }),
            }),
        ]);

        return;
    }

    if (file.type && ClipboardItem.supports?.(file.type)) {
        await navigator.clipboard.write([
            new ClipboardItem({
                [file.type]: file,
            }),
        ]);

        return;
    }

    throw new Error("This browser cannot copy this file type. Drag it into ChatGPT instead.");
}

export function dragFile(event: DragEvent, file: File, url: string): void {
    if (!event.dataTransfer) {
        return;
    }

    // Keep the original filename, MIME type and bytes in the native file payload.
    event.dataTransfer.clearData();
    event.dataTransfer.items.add(file);

    // Chromium uses DownloadURL when moving a browser-created file between windows.
    event.dataTransfer.setData("DownloadURL", `${file.type || "application/octet-stream"}:${file.name.replaceAll(":", "_")}:${url}`);

    event.dataTransfer.effectAllowed = "copy";
}
