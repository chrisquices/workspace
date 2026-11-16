<?php

return [
    'supported_file_formats' => [
        'image' => ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif'],
        'video' => ['mp4', 'mov'],
        'audio' => ['mp3', 'wav', 'ogg'],
    ],
    'uploads' => [
        'max_size' => 512 * 1024 * 1024,
        'max_files' => 1000,
    ],
];
