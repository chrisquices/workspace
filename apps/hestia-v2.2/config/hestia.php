<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Encryption
    |--------------------------------------------------------------------------
    | Key used for AES-256 per-field encryption in the Keys module.
    |
    */
    'encryption' => [
        'key' => env('ENCRYPTION_KEY', ''),
    ],

    /*
    |--------------------------------------------------------------------------
    | System Directories
    |--------------------------------------------------------------------------
    | Base directories for Hestia's data, downloads, thumbnails, and temp files.
    |
    */
    'dirs' => [
        'data' => env('DIR_DATA', storage_path('app/data')),
        'downloads' => env('DIR_DOWNLOADS', storage_path('app/downloads')),
    ],

    /*
    |--------------------------------------------------------------------------
    | Valid MIME Types
    |--------------------------------------------------------------------------
    | Shared source of truth for allowed file types. Used for both server-side
    | validation and exposed to the frontend via Inertia shared props.
    |
    */
    'valid_mime_types' => [

        // Image
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/avif',
        'image/gif',
        'image/svg+xml',

        // Video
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
    ],

    /*
    |--------------------------------------------------------------------------
    | Binary Paths
    |--------------------------------------------------------------------------
    | Paths to external binaries. In production these may not be on $PATH,
    | so configure absolute paths via environment variables.
    |
    */
    'bins' => [
        'yt_dlp' => env('BIN_YT_DLP', 'yt-dlp'),
        'gallery_dl' => env('BIN_GALLERY_DL', 'gallery-dl'),
        'ffmpeg' => env('BIN_FFMPEG', 'ffmpeg'),
        'ffprobe' => env('BIN_FFPROBE', 'ffprobe'),
        'soffice' => env('BIN_SOFFICE', 'soffice'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Browser
    |--------------------------------------------------------------------------
    | The browser to use for cookie extraction (e.g. brave, chrome, firefox).
    |
    */
    'browser' => env('BROWSER', 'brave'),

    /*
    |--------------------------------------------------------------------------
    | Real-Debrid
    |--------------------------------------------------------------------------
    */
    'real_debrid_api_key' => env('REAL_DEBRID_API_KEY', ''),

];
