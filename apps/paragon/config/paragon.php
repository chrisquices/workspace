<?php

return [
    'default_space_type' => 'multimedia',
    'space_types' => [
        'multimedia' => [
            'label' => 'Multimedia',
            'description' => 'Upload any supported file format. Mix images, videos, audio and documents in one space.',
            'allows_uploads' => true,
            'single_family' => false,
        ],
        'monomedia' => [
            'label' => 'Monomedia',
            'description' => 'Choose one file family and allow all its formats or just a few. For example, allow only MP3 files from Audio.',
            'allows_uploads' => true,
            'single_family' => true,
        ],
        'database' => [
            'label' => 'Database',
            'description' => 'Organize records in tables with columns you define. For example, a Company Data collection could contain a Customers table with first name, last name and birth date. Media uploads are disabled.',
            'allows_uploads' => false,
            'single_family' => false,
        ],
    ],
    'supported_file_formats' => [
        'image' => ['jpg', 'jpeg', 'png', 'webp', 'avif', 'gif'],
        'video' => ['mp4', 'mov'],
        'audio' => ['mp3', 'wav', 'ogg'],
        'documents' => ['pdf'],
    ],
    'uploads' => [
        'max_size' => 512 * 1024 * 1024,
        'max_files' => 1000,
    ],
    'files' => [
        'placeholder_colors' => [
            [
                'bg' => '#1f2a3a',
                'accent' => '#7a9cc6',
            ], // slate blue
            [
                'bg' => '#2a2238',
                'accent' => '#a08cc8',
            ], // lavender
            [
                'bg' => '#1e2f2b',
                'accent' => '#78b0a0',
            ], // teal
            [
                'bg' => '#33282a',
                'accent' => '#c48f96',
            ], // rose
            [
                'bg' => '#302b22',
                'accent' => '#c4a878',
            ], // amber
            [
                'bg' => '#232b22',
                'accent' => '#8fb27e',
            ], // sage
            [
                'bg' => '#2c2433',
                'accent' => '#b88cc0',
            ], // plum
            [
                'bg' => '#22292f',
                'accent' => '#8aa4b4',
            ], // steel
        ],
    ],
];
