<?php

use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Http\Request;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Process;
use Inertia\Testing\AssertableInertia as Assert;

test('renaming a conversation updates OpenCode and stays on the current conversation', function () {
    config(['services.opencode.binary' => 'opencode']);
    $title = 'Plan "résumé" & review';
    $storedTitle = 'Original title';
    Process::preventStrayProcesses();
    fakeOpenCode(function (array $arguments) use (&$storedTitle) {
        if ($arguments[2] === 'post') {
            $storedTitle = json_decode($arguments[5], true, flags: JSON_THROW_ON_ERROR)['title'];

            return Process::result();
        }

        $response = match ($arguments[3]) {
            '/api/project' => [['id' => 'project-workspace', 'canonical' => '/projects/workspace']],
            '/api/session?parentID=null&project=project-workspace&limit=10&order=desc' => [
                'data' => [['id' => 'ses_renamed', 'title' => $storedTitle]],
            ],
        };

        return Process::result(output: json_encode($response, JSON_THROW_ON_ERROR));
    });

    $this->from('/code/ses_current')->patch(route('code.rename', ['conversationId' => 'ses_renamed']), [
        'title' => '  '.$title.'  ',
    ])->assertRedirect('/code/ses_current')->assertSessionHasNoErrors();

    Process::assertRanTimes(fn (PendingProcess $process) => openCodeArguments($process) === [
        'opencode', 'api', 'post', '/api/session/ses_renamed/rename', '--data', json_encode(['title' => $title], JSON_THROW_ON_ERROR),
    ], 1);

    $this->withHeaders([
        'X-Inertia' => 'true',
        'X-Inertia-Version' => app(HandleInertiaRequests::class)->version(Request::create('/code/ses_current')) ?? '',
        'X-Inertia-Partial-Component' => 'code/Index',
        'X-Inertia-Partial-Data' => 'projects',
    ])->get('/code/ses_current')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('code/Index')
        ->where('projects.0.conversations.0.id', 'ses_renamed')
        ->where('projects.0.conversations.0.title', $title));
});

test('invalid conversation names are rejected without calling OpenCode', function (array $payload, string $message) {
    Process::preventStrayProcesses();
    Process::fake();

    $this->patchJson(route('code.rename', ['conversationId' => 'ses_test']), $payload)
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['title' => $message]);

    Process::assertNothingRan();
})->with([
    'missing name' => [[], 'The title field is required.'],
    'blank name' => [['title' => '   '], 'The title field is required.'],
    'non-string name' => [['title' => ['Name']], 'The title field must be a string.'],
    'name too long' => [['title' => str_repeat('a', 256)], 'The title field must not be greater than 255 characters.'],
]);

test('invalid rename targets are rejected without calling OpenCode', function () {
    Process::preventStrayProcesses();
    Process::fake();

    $this->patchJson('/code/not-a-session/title', ['title' => 'Name'])->assertNotFound();

    Process::assertNothingRan();
});

test('an OpenCode rename failure returns an actionable error', function () {
    config(['services.opencode.binary' => 'opencode']);
    Process::preventStrayProcesses();
    fakeOpenCode(fn () => Process::result(errorOutput: 'OpenCode unavailable', exitCode: 1));

    $this->from('/code/ses_current')->patch(route('code.rename', ['conversationId' => 'ses_test']), ['title' => 'New name'])
        ->assertRedirect('/code/ses_current')
        ->assertSessionHasErrors(['title' => 'Unable to rename the conversation. Please try again.']);

    Process::assertRanTimes(fn (PendingProcess $process) => openCodeArguments($process)[3] === '/api/session/ses_test/rename', 1);
});
