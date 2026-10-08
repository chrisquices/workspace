<?php

use App\Integrations\OpenCodeIntegration;
use App\Models\PreferredModel;
use Illuminate\Support\Facades\Process;
use Inertia\Testing\AssertableInertia as Assert;
use Mockery\MockInterface;

test('agent landing renders an unselected page regardless of the Accept header', function (string $accept) {
    $preferredModel = PreferredModel::create([
        'provider_id' => 'openrouter',
        'model_id' => 'openai/gpt-6-luna',
        'name' => 'GPT-6 Luna',
    ]);
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) {
        $mock->shouldReceive('getProjects')->once()->andReturn([]);
        $mock->shouldReceive('getModels')->once()->andReturn([
            'data' => [],
        ]);
    });

    $this->get('/agent?conversationId=ses_ignored', [
        'Accept' => $accept,
    ])
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('agent/Index')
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
            ->missing('conversation')
            ->missing('activeProjectId')
            ->missing('activeConversationId'));
})->with(['text/html', 'application/json']);

test('the conversation data route returns JSON with validated pagination without an Accept header', function (array $parameters, string $endpoint) {
    config([
        'services.opencode.binary' => 'opencode',
        'app.timezone' => 'UTC',
    ]);
    fakeOpenCode(function (array $arguments) use ($endpoint) {
        $response = match ($arguments[3]) {
            '/api/session/ses_test' => [
                'data' => [
                    'id' => 'ses_test',
                    'projectID' => 'project-workspace',
                ],
            ],
            '/api/session/active' => [
                'data' => [
                    'ses_test' => [
                        'type' => 'busy',
                    ],
                ],
            ],
            '/api/session/ses_test/permission' => [
                'data' => [
                    [
                        'id' => 'per_test',
                        'action' => 'read',
                        'resources' => ['src/*'],
                        'message' => 'Allow read?',
                    ],
                ],
            ],
            '/api/session/ses_test/form' => [
                'data' => [
                    [
                        'id' => 'form_test',
                        'title' => 'Question',
                        'fields' => [],
                        'internal' => 'excluded',
                    ],
                ],
            ],
            $endpoint => [
                'data' => [
                    [
                        'id' => 'msg_latest',
                        'type' => 'user',
                        'time' => [
                            'created' => 1000,
                        ],
                        'text' => 'Hi',
                        'internal' => 'excluded',
                    ],
                ],
                'cursor' => [
                    'next' => 'older-page',
                    'previous' => null,
                    'internal' => 'excluded',
                ],
                'internal' => 'excluded',
            ],
        };

        return Process::result(output: json_encode($response, JSON_THROW_ON_ERROR));
    });

    $this->get(route('agent.conversation', $parameters))
        ->assertOk()
        ->assertHeader('Content-Type', 'application/json')
        ->assertHeaderMissing('X-Inertia')
        ->assertExactJson([
            'conversationId' => 'ses_test',
            'projectId' => 'project-workspace',
            'conversation' => [
                'data' => [
                    'turns' => [
                        [
                            'id' => 'msg_latest',
                            'messageIds' => ['msg_latest'],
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
            ],
            'working' => true,
            'permissions' => [
                [
                    'id' => 'per_test',
                    'action' => 'read',
                    'resources' => ['src/*'],
                    'message' => 'Allow read?',
                ],
            ],
            'forms' => [
                [
                    'id' => 'form_test',
                    'title' => 'Question',
                    'fields' => [],
                ],
            ],
        ]);

    Process::assertRanTimes(function (): bool {
        return true;
    }, 5);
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

test('a conversation outside the sidebar list can be fetched without a page visit', function () {
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) {
        $mock->shouldReceive('getConversation')->once()->with('ses_older', null, 50)->andReturn([
            'data' => [],
        ]);
        $mock->shouldReceive('getConversationMetadata')->once()->with('ses_older')->andReturn([
            'id' => 'ses_older',
            'projectID' => 'project-workspace',
        ]);
        $mock->shouldReceive('isConversationActive')->once()->with('ses_older')->andReturn(false);
        $mock->shouldReceive('getPermissions')->once()->with('ses_older')->andReturn([]);
        $mock->shouldReceive('getForms')->once()->with('ses_older')->andReturn([]);
    });

    $this->get('/agent/ses_older')->assertOk()
        ->assertExactJson([
            'conversationId' => 'ses_older',
            'projectId' => 'project-workspace',
            'conversation' => [
                'data' => [
                    'turns' => [],
                ],
            ],
            'working' => false,
            'permissions' => [],
            'forms' => [],
        ])
        ->assertHeaderMissing('X-Inertia');
});

test('invalid conversation pagination is rejected before OpenCode is called', function (array $parameters, string $field) {
    Process::preventStrayProcesses();
    Process::fake();

    $this->getJson(route('agent.conversation', [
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

    $this->getJson(route('agent.conversation', [
        'conversationId' => $conversationId,
    ]))->assertStatus($status);

    Process::assertNothingRan();
})->with([
    'invalid conversation ID' => ['not-a-session', 422],
    'conversation ID contains a path' => ['ses_test/message', 404],
    'conversation ID is too long' => ['ses_'.str_repeat('a', 252), 422],
]);
