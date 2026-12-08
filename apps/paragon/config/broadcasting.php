<?php

$default = env('BROADCAST_CONNECTION', 'reverb');
$scheme = env('REVERB_SCHEME', 'http');
$secret = env('REVERB_APP_SECRET', hash_hmac('sha256', 'paragon-reverb', (string) env('APP_KEY')));
$connections = [
    'reverb' => [
        'driver' => 'reverb',
        'key' => env('REVERB_APP_KEY', 'paragon'),
        'secret' => $secret,
        'app_id' => env('REVERB_APP_ID', 'paragon'),
        'options' => [
            'host' => env('REVERB_HOST', '127.0.0.1'),
            'port' => (int) env('REVERB_PORT', 8080),
            'scheme' => $scheme,
            'useTLS' => $scheme === 'https',
        ],
        'client_options' => [
            'connect_timeout' => 1,
            'timeout' => 2,
            'verify' => env('REVERB_TLS_CA', true),
        ],
    ],
];

return [
    'default' => $default,
    'connections' => $connections,
];
