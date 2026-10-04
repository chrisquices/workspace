<?php

use App\Http\Resources\OpenCode\ConversationMessageResource;
use Illuminate\Http\Request;

test('conversation messages preserve text reasoning and tool content', function () {
    $content = [
        [
            'type' => 'text',
            'text' => 'Checking the file.',
        ],
        [
            'type' => 'reasoning',
            'text' => 'Inspect the file before editing.',
        ],
        [
            'type' => 'tool',
            'id' => 'tool_read',
            'name' => 'read',
            'state' => [
                'status' => 'completed',
                'input' => [
                    'path' => '/project/example.txt',
                ],
                'content' => [
                    [
                        'type' => 'text',
                        'text' => 'File contents',
                    ],
                ],
            ],
        ],
    ];
    $message = [
        'id' => 'msg_test',
        'type' => 'assistant',
        'time' => [
            'created' => 100,
            'completed' => 200,
        ],
        'content' => $content,
        'finish' => 'tool-calls',
    ];
    $resource = new ConversationMessageResource([
        ...$message,
        'providerState' => [
            'opaque' => 'excluded',
        ],
        'internal' => 'excluded',
    ]);

    expect($resource->resolve(new Request))->toBe($message);
});

test('conversation message fields are included only when supplied', function (array $message) {
    expect((new ConversationMessageResource($message))->resolve(new Request))->toBe($message);
})->with([
    'missing fields' => [[]],
    'user attachments' => [
        [
            'id' => 'msg_user',
            'type' => 'user',
            'text' => 'Review this file.',
            'files' => [
                [
                    'mime' => 'text/plain',
                    'url' => 'file:///project/example.txt',
                ],
            ],
            'agents' => [],
            'skills' => [],
        ],
    ],
    'explicit empty and null values' => [
        [
            'text' => '',
            'content' => [],
            'error' => null,
            'exit' => 0,
        ],
    ],
    'shell output' => [
        [
            'type' => 'shell',
            'status' => 'exited',
            'command' => 'pwd',
            'exit' => 0,
            'output' => [
                'output' => '/project',
                'cursor' => 8,
                'size' => 8,
                'truncated' => false,
            ],
        ],
    ],
    'completion outcome' => [
        [
            'type' => 'idle',
            'outcome' => 'succeeded',
        ],
    ],
]);
