<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'comfyui' => [
        'api_key' => env('COMFYUI_API_KEY', ''),
        'base_url' => env('COMFYUI_BASE_URL', 'https://cloud.comfy.org'),
        'connect_timeout' => (int) env('COMFYUI_CONNECT_TIMEOUT', 10),
        'timeout' => (int) env('COMFYUI_TIMEOUT', 60),
        'max_images' => 8,
        'max_image_kb' => 10240,
        'max_workflow_kb' => 2048,
        'max_prompt_length' => 8000,
    ],

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
