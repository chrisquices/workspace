<?php

$connection = config('broadcasting.connections.reverb');
$options = $connection['options'];
$default = 'reverb';
$servers = [
    'reverb' => [
        'host' => env('REVERB_SERVER_HOST', '127.0.0.1'),
        'port' => (int) env('REVERB_SERVER_PORT', 8080),
        'hostname' => $options['scheme'] === 'https' ? $options['host'] : null,
        'scaling' => [
            'enabled' => false,
        ],
        'pulse_ingest_interval' => 15,
    ],
];
$apps = [
    'provider' => 'config',
    'apps' => [
        [
            'key' => $connection['key'],
            'secret' => $connection['secret'],
            'app_id' => $connection['app_id'],
            'options' => $options,
            'allowed_origins' => [parse_url(config('app.url'), PHP_URL_HOST) ?: 'localhost'],
            'ping_interval' => 60,
            'max_message_size' => 10_000,
            'accept_client_events_from' => 'none',
        ],
    ],
];

return [
    'default' => $default,
    'servers' => $servers,
    'apps' => $apps,
];
