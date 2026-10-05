<?php

use App\Models\PinnedConversation;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Process;

test('pinning stores the OpenCode conversation identifier once and returns JSON without navigation', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    fakeOpenCode(fn () => Process::result(output: json_encode([
        'data' => [
            'id' => 'ses_pinned',
            'projectID' => 'project-workspace',
        ],
    ], JSON_THROW_ON_ERROR)));

    foreach (range(1, 2) as $attempt) {
        $this->post(route('pinned-conversations.store'), [
            'conversationId' => 'ses_pinned',
            'title' => 'Ignored client title',
            'id' => 123,
        ])->assertOk()->assertHeaderMissing('Location');
    }

    $this->assertDatabaseCount('pinned_conversations', 1);
    $this->assertDatabaseHas('pinned_conversations', [
        'conversation_id' => 'ses_pinned',
    ]);
    Process::assertRanTimes(fn (PendingProcess $process) => openCodeArguments($process) === ['opencode', 'api', 'get', '/api/session/ses_pinned'], 2);
});

test('conversation resources include persisted pin state across projects and after unpinning', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    PinnedConversation::create([
        'conversation_id' => 'ses_first',
    ]);
    PinnedConversation::create([
        'conversation_id' => 'ses_second',
    ]);
    fakeOpenCode(function (array $arguments) {
        $response = match ($arguments[3]) {
            '/api/project' => [
                [
                    'id' => 'project-first',
                    'canonical' => '/projects/first',
                ],
                [
                    'id' => 'project-second',
                    'canonical' => '/projects/second',
                ],
            ],
            '/api/session?parentID=null&project=project-first&limit=10&order=desc' => [
                'data' => [
                    [
                        'id' => 'ses_first',
                        'title' => 'First',
                    ],
                    [
                        'id' => 'ses_unpinned',
                        'title' => 'Unpinned',
                    ],
                ],
            ],
            '/api/session?parentID=null&project=project-second&limit=10&order=desc' => [
                'data' => [
                    [
                        'id' => 'ses_second',
                        'title' => 'Second',
                    ],
                ],
            ],
        };

        return Process::result(output: json_encode($response, JSON_THROW_ON_ERROR));
    });

    $this->get('/code/projects')->assertOk()
        ->assertJsonPath('projects.0.conversations.0.isPinned', true)
        ->assertJsonPath('projects.0.conversations.1.isPinned', false)
        ->assertJsonPath('projects.1.conversations.0.isPinned', true)
        ->assertJsonMissingPath('pinnedConversationIds');

    $this->delete(route('pinned-conversations.delete'), [
        'conversationId' => 'ses_first',
    ])
        ->assertOk()->assertHeaderMissing('Location');

    $this->get('/code/projects')->assertOk()
        ->assertJsonPath('projects.0.conversations.0.isPinned', false)
        ->assertJsonPath('projects.1.conversations.0.isPinned', true);

    Process::assertRanTimes(fn (PendingProcess $process) => openCodeArguments($process)[3] === '/api/project', 2);
});

test('unpinning removes only the selected pin even if OpenCode is unavailable', function () {
    $pin = PinnedConversation::create([
        'conversation_id' => 'ses_remove',
    ]);
    $other = PinnedConversation::create([
        'conversation_id' => 'ses_keep',
    ]);
    Process::preventStrayProcesses();
    Process::fake();

    foreach (range(1, 2) as $attempt) {
        $this->delete(route('pinned-conversations.delete'), [
            'conversationId' => 'ses_remove',
        ])
            ->assertOk()->assertHeaderMissing('Location');
    }

    $this->assertModelMissing($pin);
    $this->assertModelExists($other);
    Process::assertNothingRan();
});

test('invalid pin identifiers are rejected without changing pins or calling OpenCode', function (string $method, array $payload, string $message) {
    $pin = PinnedConversation::create([
        'conversation_id' => 'ses_keep',
    ]);
    Process::preventStrayProcesses();
    Process::fake();

    $this->json($method, '/pinned-conversations', $payload)
        ->assertUnprocessable()
        ->assertJsonValidationErrors([
            'conversationId' => $message,
        ]);

    $this->assertDatabaseCount('pinned_conversations', 1);
    $this->assertModelExists($pin);
    Process::assertNothingRan();
})->with(['POST', 'DELETE'])->with([
    'missing' => [[], 'The conversation id field is required.'],
    'non-string' => [
        [
            'conversationId' => ['ses_bad'],
        ],
        'The conversation id field must be a string.',
    ],
    'malformed' => [
        [
            'conversationId' => '../sessions',
        ],
        'The conversation id field format is invalid.',
    ],
    'too long' => [
        [
            'conversationId' => 'ses_'.str_repeat('a', 252),
        ],
        'The conversation id field must not be greater than 255 characters.',
    ],
]);

test('an unavailable or mismatched OpenCode conversation is not pinned', function (string $output, int $exitCode) {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    fakeOpenCode(fn () => Process::result(output: $output, errorOutput: 'Unavailable', exitCode: $exitCode));

    $this->post(route('pinned-conversations.store'), [
        'conversationId' => 'ses_missing',
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors([
            'conversationId' => 'Unable to pin this conversation. Please try again.',
        ]);

    $this->assertDatabaseCount('pinned_conversations', 0);
    Process::assertRanTimes(fn (PendingProcess $process) => openCodeArguments($process)[3] === '/api/session/ses_missing', 1);
})->with([
    'unavailable' => ['', 1],
    'invalid JSON' => ['{', 0],
    'wrong conversation' => ['{"data":{"id":"ses_other","projectID":"project-workspace"}}', 0],
]);
