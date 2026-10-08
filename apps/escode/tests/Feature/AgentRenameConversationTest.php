<?php

use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Process;

test('renaming a conversation updates its live title', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    $title = 'Plan "résumé" & review';
    $storedTitle = 'Original title';
    fakeOpenCode(function (array $arguments) use (&$storedTitle) {
        if ($arguments[2] === 'patch' && $arguments[3] === '/api/session/ses_renamed') {
            $storedTitle = json_decode($arguments[5], true, flags: JSON_THROW_ON_ERROR)['title'];

            return Process::result();
        }

        if ($arguments[2] !== 'get') {
            return Process::result(errorOutput: 'HTTP 404 Not Found', exitCode: 1);
        }

        $response = match ($arguments[3]) {
            '/api/project' => [
                [
                    'id' => 'project-workspace',
                    'canonical' => '/projects/workspace',
                ],
            ],
            '/api/session?parentID=null&project=project-workspace&limit=10&order=desc' => [
                'data' => [
                    [
                        'id' => 'ses_renamed',
                        'title' => $storedTitle,
                    ],
                ],
            ],
        };

        return Process::result(output: json_encode($response, JSON_THROW_ON_ERROR));
    });

    $this->patch(route('agent.rename', [
        'conversationId' => 'ses_renamed',
    ]), [
        'title' => '  '.$title.'  ',
    ])->assertOk()->assertHeaderMissing('Location');

    Process::assertRanTimes(fn (PendingProcess $process) => openCodeArguments($process) === [
        'opencode',
        'api',
        'patch',
        '/api/session/ses_renamed',
        '--data',
        json_encode([
            'title' => $title,
        ], JSON_THROW_ON_ERROR),
    ], 1);

    $this->get('/agent/projects')->assertOk()
        ->assertJsonPath('projects.0.conversations.0.title', $title);
});

test('invalid conversation names are rejected without calling OpenCode', function (array $payload, string $message) {
    Process::preventStrayProcesses();
    Process::fake();

    $this->patchJson(route('agent.rename', [
        'conversationId' => 'ses_test',
    ]), $payload)
        ->assertUnprocessable()
        ->assertJsonValidationErrors([
            'title' => $message,
        ]);

    Process::assertNothingRan();
})->with([
    'missing name' => [[], 'The title field is required.'],
    'blank name' => [
        [
            'title' => '   ',
        ],
        'The title field is required.',
    ],
    'non-string name' => [
        [
            'title' => ['Name'],
        ],
        'The title field must be a string.',
    ],
    'name too long' => [
        [
            'title' => str_repeat('a', 256),
        ],
        'The title field must not be greater than 255 characters.',
    ],
]);

test('invalid rename targets are rejected without calling OpenCode', function () {
    Process::preventStrayProcesses();
    Process::fake();

    $this->patchJson('/agent/not-a-session/title', [
        'title' => 'Name',
    ])->assertUnprocessable()->assertJsonValidationErrors([
        'conversationId' => 'The conversation id field format is invalid.',
    ]);

    Process::assertNothingRan();
});

test('an OpenCode rename failure returns a field error', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    fakeOpenCode(fn () => Process::result(errorOutput: 'OpenCode unavailable', exitCode: 1));

    $this->patch(route('agent.rename', [
        'conversationId' => 'ses_test',
    ]), [
        'title' => 'New name',
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors([
            'title' => 'Unable to rename the conversation. Please try again.',
        ]);

    Process::assertRanTimes(fn (PendingProcess $process) => openCodeArguments($process)[3] === '/api/session/ses_test', 1);
});
