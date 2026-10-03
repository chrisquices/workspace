export const VALID_MIME_TYPES = [
    // Images
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
    'image/gif',
    'image/svg+xml',

    // Videos
    'video/mp4',
    'video/x-m4v',
    'video/webm',
    'video/quicktime',
    'video/x-matroska',

    // Audio
    'audio/mpeg',
    'audio/wav',
    'audio/ogg',

    // Documents
    'application/pdf',
    'text/plain',
] as const;

export type ValidMimeType = (typeof VALID_MIME_TYPES)[number];

export function isValidMimeType(type: string): type is ValidMimeType {
    return VALID_MIME_TYPES.includes(type as ValidMimeType);
}

// --- Category subsets --------------------------------------------------------------------------------
export const IMAGE_MIME_TYPES = VALID_MIME_TYPES.filter((t) => t.startsWith('image/'));
export const VIDEO_MIME_TYPES = VALID_MIME_TYPES.filter((t) => t.startsWith('video/'));
export const AUDIO_MIME_TYPES = VALID_MIME_TYPES.filter((t) => t.startsWith('audio/'));
export const PDF_MIME_TYPES = VALID_MIME_TYPES.filter((t) => t.startsWith('application/pdf'));

// --- Helper functions --------------------------------------------------------------------------------
export const isImage = (type: string | null) => IMAGE_MIME_TYPES.includes(type as ValidMimeType);
export const isVideo = (type: string | null) => VIDEO_MIME_TYPES.includes(type as ValidMimeType);
export const isAudio = (type: string | null) => AUDIO_MIME_TYPES.includes(type as ValidMimeType);
export const isPdf = (type: string | null) => PDF_MIME_TYPES.includes(type as ValidMimeType);
export const isTxt = (type: string | null) => type === 'text/plain';

// --- Formatted friendly names -------------------------------------------------------------------------
export function formatMime(type: string): string {
    if (!isValidMimeType(type)) return type;

    // Special-case SVG
    if (type === 'image/svg+xml') return 'Image / SVG';

    const [main, subRaw] = type.split('/');
    const sub = subRaw.replace('+xml', '').replace('-', ' ').toUpperCase();

    return `${capitalize(main)} / ${sub}`;
}

function capitalize(s: string) {
    return s.charAt(0).toUpperCase() + s.slice(1);
}
//
// export async function detectMime(fullPath: string, name: string): Promise<string | null> {
//     // dynamically import — Vite won't touch this
//     const { fileTypeFromFile } = await import('file-type');
//
//     const sig = await fileTypeFromFile(fullPath);
//     if (sig?.mime) return sig.mime;
//
//     const extMime = mimeLookup(name);
//     return typeof extMime === "string" ? extMime : null;
// }
