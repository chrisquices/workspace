<?php

use App\Models\PreferredModel;
use Illuminate\Support\Facades\Process;
use Inertia\Testing\AssertableInertia as Assert;

test('the conversation is returned with validated pagination', function (array $parameters, string $endpoint) {
    config([
        'services.opencode.binary' => 'opencode',
        'app.timezone' => 'UTC',
    ]);
    $preferredModel = PreferredModel::create([
        'provider_id' => 'openrouter',
        'model_id' => 'openai/gpt-6-luna',
        'name' => 'GPT-6 Luna',
    ]);
    $conversation = [
        'data' => [
            [
                'id' => 'msg_latest',
                'type' => 'user',
                'time' => [
                    'created' => 1000,
                ],
                'text' => 'Hi',
            ],
        ],
        'cursor' => [
            'next' => 'older-page',
            'previous' => null,
        ],
    ];

    Process::preventStrayProcesses();
    fakeOpenCode(function (array $arguments) use ($conversation, $endpoint) {
        $response = match ($arguments[3]) {
            '/api/project' => [],
            '/api/model' => [
                'data' => [],
            ],
            '/api/session/ses_test' => [
                'data' => [
                    'id' => 'ses_test',
                    'projectID' => 'project-workspace',
                ],
            ],
            $endpoint => [
                ...$conversation,
                'data' => [
                    [
                        ...$conversation['data'][0],
                        'internal' => 'excluded',
                    ],
                ],
                'cursor' => [
                    ...$conversation['cursor'],
                    'internal' => 'excluded',
                ],
                'internal' => 'excluded',
            ],
        };

        return Process::result(output: json_encode($response, JSON_THROW_ON_ERROR));
    });

    $this->get(route('code.index', $parameters))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('code/Index')
            ->where('projects', [])
            ->where('preferredModels', [
                [
                    'id' => $preferredModel->id,
                    'providerId' => 'openrouter',
                    'modelId' => 'openai/gpt-6-luna',
                    'name' => 'GPT-6 Luna',
                    'metadata' => [],
                ],
            ])
            ->where('conversation', [
                'data' => [
                    'turns' => [
                        [
                            'id' => 'msg_latest',
                            'status' => 'running',
                            'startedAt' => 1000,
                            'startedAtFormatted' => '12:00 AM',
                            'endedAt' => null,
                            'endedAtFormatted' => null,
                            'user' => [
                                'id' => 'msg_latest',
                                'text' => 'Hi',
                                'files' => [],
                            ],
                            'activity' => [],
                            'result' => null,
                        ],
                    ],
                    'cursor' => [
                        'next' => 'older-page',
                        'previous' => null,
                    ],
                ],
            ])
            ->where('activeProjectId', 'project-workspace')
            ->where('activeConversationId', 'ses_test')
            ->missing('selectedConversation'));
})->with([
    'latest messages by default' => [
        [
            'conversationId' => 'ses_test',
        ],
        '/api/session/ses_test/message?limit=50&order=desc',
    ],
    'an older page with a custom limit' => [
        [
            'conversationId' => 'ses_test',
            'cursor' => 'older+/=&?',
            'limit' => '25',
        ],
        '/api/session/ses_test/message?limit=25&cursor=older%2B%2F%3D%26%3F',
    ],
]);

test('the active project is identified when the conversation is outside the latest ten', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    Process::preventStrayProcesses();
    fakeOpenCode(function (array $arguments) {
        $response = match ($arguments[3]) {
            '/api/project' => [
                [
                    'id' => 'project-workspace',
                    'canonical' => '/projects/workspace',
                ],
            ],
            '/api/model' => [
                'data' => [],
            ],
            '/api/session?parentID=null&project=project-workspace&limit=10&order=desc' => [
                'data' => array_map(fn (int $id) => [
                    'id' => 'ses_recent'.$id,
                ], range(1, 10)),
            ],
            '/api/session/ses_older' => [
                'data' => [
                    'id' => 'ses_older',
                    'projectID' => 'project-workspace',
                ],
            ],
            '/api/session/ses_older/message?limit=50&order=desc' => [
                'data' => [],
            ],
        };

        return Process::result(output: json_encode($response, JSON_THROW_ON_ERROR));
    });

    $this->get(route('code.index', [
        'conversationId' => 'ses_older',
    ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('code/Index')
            ->has('projects.0.conversations', 10)
            ->where('activeProjectId', 'project-workspace')
            ->where('activeConversationId', 'ses_older'));
});

test('invalid conversation pagination is rejected before OpenCode is called', function (array $parameters, string $field) {
    Process::preventStrayProcesses();
    Process::fake();

    $this->getJson(route('code.index', [
        'conversationId' => 'ses_test',
        ...$parameters,
    ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);

    Process::assertNothingRan();
})->with([
    'cursor is an array' => [
        [
            'cursor' => ['older-page'],
        ],
        'cursor',
    ],
    'cursor is too long' => [
        [
            'cursor' => str_repeat('a', 4097),
        ],
        'cursor',
    ],
    'limit is zero' => [
        [
            'limit' => 0,
        ],
        'limit',
    ],
    'limit exceeds the maximum' => [
        [
            'limit' => 101,
        ],
        'limit',
    ],
    'limit is not an integer' => [
        [
            'limit' => '1.5',
        ],
        'limit',
    ],
]);

test('invalid conversation IDs are rejected before OpenCode is called', function (string $conversationId, int $status) {
    Process::preventStrayProcesses();
    Process::fake();

    $this->getJson(route('code.index', [
        'conversationId' => $conversationId,
    ]))->assertStatus($status);

    Process::assertNothingRan();
})->with([
    'invalid conversation ID' => ['not-a-session', 422],
    'conversation ID contains a path' => ['ses_test/message', 404],
    'conversation ID is too long' => ['ses_'.str_repeat('a', 252), 422],
]);
