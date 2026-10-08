<?php

use App\Integrations\OpenCodeIntegration;
use App\Services\GitService;
use Illuminate\Support\Facades\Process;

beforeEach(function () {
    Process::preventStrayProcesses();
});

test('review returns separate staged and unstaged previews for the conversation checkout', function () {
    $this->mock(OpenCodeIntegration::class)->shouldReceive('getConversationMetadata')->once()->with('ses_test')->andReturn([
        'location' => [
            'directory' => '/projects/workspace',
        ],
    ]);
    $this->mock(GitService::class)->shouldReceive('changes')->once()->with('/projects/workspace')->andReturn([
        'unstaged' => [
            [
                'file' => 'file.ts',
                'status' => 'modified',
                'patch' => "@@ -1 +1 @@\n-index\n+disk\n",
            ],
        ],
        'staged' => [
            [
                'file' => 'file.ts',
                'status' => 'modified',
                'patch' => "@@ -1 +1 @@\n-head\n+index\n",
            ],
        ],
    ]);

    $this->getJson(route('agent.changes', [
        'conversationId' => 'ses_test',
    ]))
        ->assertOk()
        ->assertJsonCount(1, 'data.unstaged')
        ->assertJsonCount(1, 'data.staged')
        ->assertJsonPath('data.unstaged.0.before', "index\n")
        ->assertJsonPath('data.unstaged.0.after', "disk\n")
        ->assertJsonPath('data.staged.0.before', "head\n")
        ->assertJsonPath('data.staged.0.after', "index\n");
});

test('a file action uses the conversation checkout and preserves the exact filename', function (string $action, string $method) {
    $path = " src/[draft] file's.ts ";
    $this->mock(OpenCodeIntegration::class)->shouldReceive('getConversationMetadata')->once()->with('ses_test')->andReturn([
        'location' => [
            'directory' => '/projects/workspace',
        ],
    ]);
    $this->mock(GitService::class)->shouldReceive($method)->once()->with('/projects/workspace', $path);

    $this->postJson(route('agent.'.$action, [
        'conversationId' => 'ses_test',
    ]), [
        'path' => $path,
        'directory' => '/ignored/client/path',
    ])
        ->assertNoContent();
})->with([['stage', 'stageFile'], ['unstage', 'unstageFile']]);

test('invalid file action data is rejected before inspecting the checkout', function (array $data) {
    $this->mock(OpenCodeIntegration::class)->shouldNotReceive('getConversationMetadata');
    $this->mock(GitService::class)->shouldNotReceive('stageFile');

    $this->postJson(route('agent.stage', [
        'conversationId' => 'ses_test',
    ]), $data)
        ->assertUnprocessable()
        ->assertJsonValidationErrors('path');
})->with([
    'missing path' => [[]],
    'empty path' => [
        [
            'path' => '',
        ],
    ],
    'array path' => [
        [
            'path' => ['file.ts'],
        ],
    ],
    'oversized path' => [
        [
            'path' => str_repeat('a', 4097),
        ],
    ],
]);

test('a stale file action returns a conflict that can be shown in review', function (string $action, string $method) {
    $this->mock(OpenCodeIntegration::class)->shouldReceive('getConversationMetadata')->once()->andReturn([
        'location' => [
            'directory' => '/projects/workspace',
        ],
    ]);
    $this->mock(GitService::class)->shouldReceive($method)->once()->andThrow(new InvalidArgumentException('The file has changed.'));

    $this->postJson(route('agent.'.$action, [
        'conversationId' => 'ses_test',
    ]), [
        'path' => 'file.ts',
    ])
        ->assertStatus(409)
        ->assertJsonPath('message', 'The file has changed.');
})->with([['stage', 'stageFile'], ['unstage', 'unstageFile']]);

test('a failed file action returns a useful error without command output', function (string $action, string $method) {
    $this->mock(OpenCodeIntegration::class)->shouldReceive('getConversationMetadata')->once()->andReturn([
        'location' => [
            'directory' => '/projects/workspace',
        ],
    ]);
    $this->mock(GitService::class)->shouldReceive($method)->once()->andThrow(new RuntimeException('Internal command output'));

    $this->postJson(route('agent.'.$action, [
        'conversationId' => 'ses_test',
    ]), [
        'path' => 'file.ts',
    ])
        ->assertStatus(502)
        ->assertJsonPath('message', 'Unable to '.$action.' this file. Please try again.');
})->with([['stage', 'stageFile'], ['unstage', 'unstageFile']]);

test('file actions reject a conversation with no checkout', function () {
    $this->mock(OpenCodeIntegration::class)->shouldReceive('getConversationMetadata')->once()->andReturn([]);
    $this->mock(GitService::class)->shouldNotReceive('stageFile');

    $this->postJson(route('agent.stage', [
        'conversationId' => 'ses_test',
    ]), [
        'path' => 'file.ts',
    ])->assertStatus(502);
});
