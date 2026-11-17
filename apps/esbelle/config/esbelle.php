<?php

return [
    'pixelforge' => [
        'base_url' => env('PIXELFORGE_API_BASE_URL', 'https://pixelforge.promptedit.dev'),
        'api_version' => env('PIXELFORGE_API_VERSION', 'v1'),
        'api_key' => env('PIXELFORGE_API_KEY'),
        'webhook_secret' => env('PIXELFORGE_WEBHOOK_SECRET'),
    ],
    'supported_file_formats' => [
        'image' => ['jpg', 'jpeg', 'png'],
        'video' => [],
        'audio' => [],
    ],
    'uploads' => [
        'max_size' => 10 * 1024 * 1024,
        'max_files' => 4,
    ],
];
