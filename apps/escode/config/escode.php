<?php

return [
    'composer' => [
        'code' => [
            'attachmentsAllowedExtensions' => [
                'extensions' => ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'mp4', 'mov', 'mp3', 'wav', 'ogg'],
                'extensionsFormatted' => ['JPG', 'JPEG', 'PNG', 'WEBP', 'AVIF', 'GIF', 'MP4', 'MOV', 'MP3', 'WAV', 'OGG'],
                'maxSize' => 512 * 1024 * 1024,
                'maxSizeFormatted' => '512 MiB',
                'maxTotalSize' => null,
                'maxTotalSizeFormatted' => 'Unlimited',
                'maxFiles' => 14,
                'maxFilesFormatted' => '14',
                'multiple' => true,
            ],
        ],
    ],
];
