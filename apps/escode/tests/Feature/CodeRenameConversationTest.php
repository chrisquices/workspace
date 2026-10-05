<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\PinnedConversation;
use Illuminate\Http\Request;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Process;

test('renaming a pinned conversation updates its live title and preserves its pin', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    PinnedConversation::create([
        'conversation_id' => 'ses_renamed',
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

    $this->from('/code/ses_current')->patch(route('code.rename', [
        'conversationId' => 'ses_renamed',
    ]), [
        'title' => '  '.$title.'  ',
    ])->assertRedirect('/code/ses_current')->assertSessionHasNoErrors();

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

    $this->withHeaders([
        'X-Inertia' => 'true',
        'X-Inertia-Version' => app(HandleInertiaRequests::class)->version(Request::create('/code/ses_current')) ?? '',
        'X-Inertia-Partial-Component' => 'code/Index',
        'X-Inertia-Partial-Data' => 'projects',
    ])->get('/code/ses_current')->assertOk()
        ->assertJsonPath('props.projects.0.conversations.0.title', $title)
        ->assertJsonPath('props.projects.0.conversations.0.isPinned', true)
        ->assertJsonMissingPath('props.pinnedConversationIds');
});

test('invalid conversation names are rejected without calling OpenCode', function (array $payload, string $message) {
    Process::preventStrayProcesses();
    Process::fake();

    $this->patchJson(route('code.rename', [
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

    $this->patchJson('/code/not-a-session/title', [
        'title' => 'Name',
    ])->assertUnprocessable()->assertJsonValidationErrors([
        'conversationId' => 'The conversation id field format is invalid.',
    ]);

    Process::assertNothingRan();
});

test('an OpenCode rename failure preserves the pin and returns a field error', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    $pin = PinnedConversation::create([
        'conversation_id' => 'ses_test',
    ]);
    fakeOpenCode(fn () => Process::result(errorOutput: 'OpenCode unavailable', exitCode: 1));

    $this->from('/code/ses_current')->patch(route('code.rename', [
        'conversationId' => 'ses_test',
    ]), [
        'title' => 'New name',
    ])
        ->assertRedirect('/code/ses_current')
        ->assertSessionHasErrors([
            'title' => 'Unable to rename the conversation. Please try again.',
        ]);

    $this->assertModelExists($pin);
    Process::assertRanTimes(fn (PendingProcess $process) => openCodeArguments($process)[3] === '/api/session/ses_test', 1);
});
