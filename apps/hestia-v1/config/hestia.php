<?php

return [

    'encryption' => [
        'key' => env('PASSWORD_ENCRYPTION_KEY', ''),
    ],

    /*
|--------------------------------------------------------------------------
| System Directories
|--------------------------------------------------------------------------
| Base directories for Hestia's data, downloads, thumbnails, and temp files.
|
*/
    'dirs' => [
        'data' => env('HESTIA_DATA_DIR', storage_path('app/data')),
        'downloads' => env('HESTIA_DOWNLOADS_DIR', storage_path('app/downloads')),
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
