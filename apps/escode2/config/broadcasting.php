<?php

return [
    'default' => env('BROADCAST_CONNECTION', 'reverb'),
    'connections' => [
        'null' => [
            'driver' => 'null',
        ],
        'reverb' => [
            'driver' => 'reverb',
            'key' => env('REVERB_APP_KEY', 'escode'),
            'secret' => env('REVERB_APP_SECRET', hash_hmac('sha256', 'escode-reverb', (string) env('APP_KEY'))),
            'app_id' => env('REVERB_APP_ID', 'escode'),
            'options' => [
                'host' => env('REVERB_HOST', '127.0.0.1'),
                'port' => env('REVERB_PORT', 8080),
                'scheme' => env('REVERB_SCHEME', 'http'),
                'useTLS' => env('REVERB_SCHEME', 'http') === 'https',
            ],
            'client_options' => [
                'connect_timeout' => 2,
                'timeout' => 3,
            ],
        ],
    ],
];
