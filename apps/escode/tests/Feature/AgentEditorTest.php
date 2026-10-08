<?php

use App\Integrations\OpenCodeIntegration;
use App\Models\Setting;
use App\Services\EditorService;
use App\Services\GitService;
use Illuminate\Support\Facades\Process;

beforeEach(function () {
    Process::preventStrayProcesses();
});

test('opening a file without a selected editor returns a settings reminder', function () {
    $this->mock(OpenCodeIntegration::class)->shouldNotReceive('getConversationMetadata');
    $this->mock(EditorService::class)->shouldNotReceive('open');

    $this->postJson(route('agent.editor.open', [
        'conversationId' => 'ses_test',
    ]), [
        'path' => 'file.php',
    ])
        ->assertStatus(409)
        ->assertJsonPath('message', 'Choose an editor in Settings before opening a file.');
});

test('the launcher uses the latest saved editor and the review root', function () {
    $setting = Setting::create([
        'editor' => 'phpstorm',
    ]);
    $path = " src/[draft] file's.php ";
    $this->mock(OpenCodeIntegration::class)->shouldReceive('getConversationMetadata')->twice()->with('ses_test')->andReturn([
        'location' => [
            'directory' => '/projects/workspace/apps/escode',
        ],
    ]);
    $this->mock(GitService::class)->shouldReceive('root')->twice()->with('/projects/workspace/apps/escode')->andReturn('/projects/workspace');
    $launcher = $this->mock(EditorService::class);
    $launcher->shouldReceive('open')->once()->with('phpstorm', '/projects/workspace', $path);
    $launcher->shouldReceive('open')->once()->with('cursor', '/projects/workspace', $path);

    $this->postJson(route('agent.editor.open', [
        'conversationId' => 'ses_test',
    ]), [
        'path' => $path,
        'directory' => '/ignored',
        'editor' => 'vscode',
    ])->assertNoContent();

    $setting->update([
        'editor' => 'cursor',
    ]);

    $this->postJson(route('agent.editor.open', [
        'conversationId' => 'ses_test',
    ]), [
        'path' => $path,
    ])->assertNoContent();
});

test('invalid launcher input is rejected before resolving the project', function () {
    $this->mock(OpenCodeIntegration::class)->shouldNotReceive('getConversationMetadata');
    $this->mock(EditorService::class)->shouldNotReceive('open');

    $this->postJson(route('agent.editor.open', [
        'conversationId' => 'ses_test',
    ]), [
        'path' => ['file.php'],
    ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('path');
});

test('launcher errors can be shown as toasts without exposing command output', function () {
    Setting::create([
        'editor' => 'vscode',
    ]);
    $this->mock(OpenCodeIntegration::class)->shouldReceive('getConversationMetadata')->once()->andReturn([
        'location' => [
            'directory' => '/projects/workspace',
        ],
    ]);
    $this->mock(GitService::class)->shouldReceive('root')->once()->andReturn('/projects/workspace');
    $this->mock(EditorService::class)->shouldReceive('open')->once()->andThrow(new RuntimeException('Internal command output'));

    $this->postJson(route('agent.editor.open', [
        'conversationId' => 'ses_test',
    ]), [
        'path' => 'file.php',
    ])
        ->assertStatus(502)
        ->assertExactJson([
            'message' => 'Unable to open the editor. Check that it is installed and the project is available.',
        ]);
});
