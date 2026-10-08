<?php

use App\Http\Resources\OpenCode\ConversationResource;
use Illuminate\Http\Request;
use Tests\TestCase;

uses(TestCase::class);

test('conversations group messages into turns and preserve pagination cursors', function () {
    config([
        'app.timezone' => 'UTC',
    ]);
    $messages = [
        [
            'id' => 'msg_latest',
            'type' => 'assistant',
            'time' => [
                'created' => 2000,
                'completed' => 3000,
            ],
            'finish' => 'stop',
            'content' => [
                [
                    'type' => 'text',
                    'text' => 'Hello!',
                ],
            ],
        ],
        [
            'id' => 'msg_previous',
            'type' => 'user',
            'time' => [
                'created' => 1000,
            ],
            'text' => 'Hi',
        ],
    ];
    $resource = new ConversationResource([
        'id' => 'ses_test',
        'title' => 'Greeting',
        'data' => array_map(fn (array $message) => [
            ...$message,
            'internal' => 'excluded',
        ], $messages),
        'cursor' => [
            'previous' => null,
            'next' => 'older+/=&?',
            'internal' => 'excluded',
        ],
        'internal' => 'excluded',
    ]);

    expect($resource->resolve(new Request))->toBe([
        'id' => 'ses_test',
        'title' => 'Greeting',
        'turns' => [
            [
                'id' => 'msg_previous',
                'messageIds' => ['msg_previous', 'msg_latest'],
                'status' => 'completed',
                'startedAt' => 1000,
                'startedAtFormatted' => '12:00 AM',
                'endedAt' => 3000,
                'endedAtFormatted' => '12:00 AM',
                'user' => [
                    'id' => 'msg_previous',
                    'text' => 'Hi',
                    'files' => [],
                ],
                'activity' => [],
                'result' => [
                    'id' => 'msg_latest',
                    'text' => 'Hello!',
                    'files' => [],
                ],
            ],
        ],
        'cursor' => [
            'previous' => null,
            'next' => 'older+/=&?',
        ],
    ]);
});

test('conversation attachments expose URLs without embedding base64 data', function () {
    $resource = new ConversationResource([
        'data' => [[
            'id' => 'msg_image',
            'type' => 'user',
            'time' => [
                'created' => 1000,
            ],
            'files' => [[
                'name' => 'image.png',
                'mime' => 'image/png',
                'data' => 'c2VjcmV0LWltYWdlLWRhdGE=',
            ]],
        ]],
    ], 'ses_image');

    $conversation = $resource->resolve(new Request);

    expect($conversation['turns'][0]['user']['files'])->toBe([[
        'name' => 'image.png',
        'mime' => 'image/png',
        'url' => '/agent/ses_image/messages/msg_image/files/0',
    ]]);
    expect(json_encode($conversation))->not->toContain('c2VjcmV0LWltYWdlLWRhdGE=');
});

test('conversation fields are included only when supplied', function (array $conversation, array $expected) {
    expect((new ConversationResource($conversation))->resolve(new Request))->toBe($expected);
})->with([
    'missing fields' => [[], []],
    'empty messages' => [
        [
            'data' => [],
        ],
        [
            'turns' => [],
        ],
    ],
    'missing cursor direction' => [
        [
            'cursor' => [
                'next' => null,
            ],
        ],
        [
            'cursor' => [
                'next' => null,
            ],
        ],
    ],
    'empty cursor' => [
        [
            'cursor' => [],
        ],
        [
            'cursor' => [],
        ],
    ],
    'explicit null cursor' => [
        [
            'cursor' => null,
        ],
        [
            'cursor' => null,
        ],
    ],
]);
