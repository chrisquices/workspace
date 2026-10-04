<?php

use App\Integrations\OpenCodeIntegration;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Process\Exceptions\ProcessFailedException;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Process;

test('OpenCode returns the complete models response', function (array $models) {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    $response = [
        'location' => [
            'directory' => '/projects/escode',
        ],
        'data' => $models,
    ];
    Process::preventStrayProcesses();
    fakeOpenCode(fn () => Process::result(output: json_encode($response, JSON_THROW_ON_ERROR)));

    expect(app(OpenCodeIntegration::class)->getModels())->toBe($response);

    Process::assertRanTimes(fn (PendingProcess $process) => openCodeArguments($process) === ['opencode', 'api', 'get', '/api/model'], 1);
})->with([
    'full model details' => [
        [
            [
                'id' => 'openai/gpt-6-luna',
                'modelID' => 'openai/gpt-6-luna',
                'providerID' => 'openrouter',
                'name' => 'GPT-6 Luna',
                'settings' => [
                    'baseURL' => 'https://example.test/api',
                ],
                'capabilities' => [
                    'tools' => true,
                    'input' => ['text', 'image'],
                    'output' => ['text'],
                ],
                'cost' => [
                    [
                        'input' => 0.1,
                        'output' => 0.5,
                    ],
                ],
                'variants' => [
                    [
                        'id' => 'low',
                        'settings' => [
                            'reasoning' => [
                                'effort' => 'low',
                            ],
                        ],
                    ],
                ],
            ],
        ],
    ],
    'empty catalog' => [[]],
]);

test('invalid models responses are rejected', function (string $output, string $exception) {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    Process::preventStrayProcesses();
    fakeOpenCode(fn () => Process::result(output: $output));

    expect(fn () => app(OpenCodeIntegration::class)->getModels())->toThrow($exception);
})->with([
    'invalid JSON' => ['not JSON', JsonException::class],
    'non-object response' => ['null', UnexpectedValueException::class],
    'missing models' => ['{}', UnexpectedValueException::class],
    'invalid models' => ['{"data":"invalid"}', UnexpectedValueException::class],
    'models are not a list' => ['{"data":{"model":{}}}', UnexpectedValueException::class],
]);

test('a failed OpenCode command is reported when loading models', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    Process::preventStrayProcesses();
    fakeOpenCode(fn () => Process::result(errorOutput: 'OpenCode unavailable', exitCode: 1));

    expect(fn () => app(OpenCodeIntegration::class)->getModels())->toThrow(ProcessFailedException::class);
});

test('OpenCode works without its installation directory on PATH', function (bool $configured) {
    $home = sys_get_temp_dir().'/escode-opencode-'.bin2hex(random_bytes(8));
    $directory = $configured
        ? $home.'/custom bin'
        : $home.'/Library/Application Support/Herd/config/nvm/versions/node/v22.22.0/bin';
    $binary = $directory.'/opencode';
    $originalHome = getenv('HOME');
    $originalPath = getenv('PATH');

    try {
        mkdir($directory, 0777, true);
        file_put_contents($binary, <<<'SH'
#!/bin/sh
[ "$1" = "api" ] && [ "$2" = "get" ] || exit 1

case "$3" in
    /api/project)
        printf '%s' '[{"id":"project-workspace","canonical":"/projects/workspace","name":"Workspace"}]'
        ;;
    '/api/session?parentID=null&project=project-workspace&order=desc'|'/api/session?parentID=null&project=project-workspace&limit=10&order=desc')
        printf '%s' '{"data":[{"id":"session-test","projectID":"project-workspace"}],"cursor":{}}'
        ;;
    *)
        exit 1
        ;;
esac
SH);
        chmod($binary, 0755);

        putenv('HOME='.$home);
        putenv('PATH=/usr/bin:/bin');
        config([
            'services.opencode.binary' => $configured ? $binary : null,
        ]);

        $integration = app(OpenCodeIntegration::class);

        expect($integration->getProjects())->toBe([
            [
                'id' => 'project-workspace',
                'canonical' => '/projects/workspace',
                'name' => 'Workspace',
                'conversations' => [
                    [
                        'id' => 'session-test',
                        'projectID' => 'project-workspace',
                    ],
                ],
            ],
        ])->and($integration->getConversations(projectId: 'project-workspace'))->toBe([
            'data' => [
                [
                    'id' => 'session-test',
                    'projectID' => 'project-workspace',
                ],
            ],
            'cursor' => [],
        ]);
    } finally {
        putenv($originalHome === false ? 'HOME' : 'HOME='.$originalHome);
        putenv($originalPath === false ? 'PATH' : 'PATH='.$originalPath);
        (new Filesystem)->deleteDirectory($home);
    }
})->with([
    'Herd installation discovery' => false,
    'configured executable' => true,
]);

test('project conversation pagination rejects invalid or repeated cursors', function (mixed $cursor) {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    Process::preventStrayProcesses();
    fakeOpenCode(function (array $arguments) use ($cursor) {
        $response = $arguments[3] === '/api/project'
            ? [
                [
                    'id' => 'project-workspace',
                ],
            ]
            : [
                'data' => [],
                'cursor' => [
                    'next' => $cursor,
                ],
            ];

        return Process::result(output: json_encode($response, JSON_THROW_ON_ERROR));
    });

    expect(fn () => app(OpenCodeIntegration::class)->getProjects())
        ->toThrow(UnexpectedValueException::class, 'OpenCode returned an invalid conversations cursor.');
})->with([
    'empty cursor' => [''],
    'non-string cursor' => [42],
    'repeating cursor' => ['same-page'],
]);

test('invalid conversation metadata is rejected before using its project ID', function (string $output, string $exception) {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    Process::preventStrayProcesses();
    fakeOpenCode(fn () => Process::result(output: $output));

    expect(fn () => app(OpenCodeIntegration::class)->getConversationMetadata('ses_test'))->toThrow($exception);
})->with([
    'invalid JSON' => ['not JSON', JsonException::class],
    'missing metadata' => ['{}', UnexpectedValueException::class],
    'invalid metadata' => ['{"data":"invalid"}', UnexpectedValueException::class],
    'missing project ID' => ['{"data":{"id":"ses_test"}}', UnexpectedValueException::class],
    'invalid project ID' => ['{"data":{"id":"ses_test","projectID":42}}', UnexpectedValueException::class],
]);

test('a conversation opens with the latest 50 messages and its pagination cursors', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    $response = [
        'data' => [
            [
                'id' => 'msg_latest',
            ],
            [
                'id' => 'msg_previous',
            ],
        ],
        'cursor' => [
            'next' => 'older-page',
            'previous' => null,
        ],
    ];
    Process::preventStrayProcesses();
    fakeOpenCode(fn () => Process::result(output: json_encode($response, JSON_THROW_ON_ERROR)));

    $conversation = app(OpenCodeIntegration::class)->getConversation('ses_test');

    expect($conversation)->toBe($response);
    Process::assertRan(function (PendingProcess $process) {
        parse_str(parse_url(openCodeArguments($process)[3], PHP_URL_QUERY), $query);

        return array_slice(openCodeArguments($process), 0, 3) === ['opencode', 'api', 'get']
            && parse_url(openCodeArguments($process)[3], PHP_URL_PATH) === '/api/session/ses_test/message'
            && $query === [
                'limit' => '50',
                'order' => 'desc',
            ];
    });
});

test('a conversation follows an opaque cursor with a custom page size and no order override', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    $response = [
        'data' => [],
        'cursor' => [
            'next' => null,
            'previous' => 'newer-page',
        ],
    ];
    Process::preventStrayProcesses();
    fakeOpenCode(fn () => Process::result(output: json_encode($response, JSON_THROW_ON_ERROR)));

    $conversation = app(OpenCodeIntegration::class)->getConversation('ses_test', cursor: 'older+/=&?', limit: 25);

    expect($conversation)->toBe($response);
    Process::assertRan(function (PendingProcess $process) {
        parse_str(parse_url(openCodeArguments($process)[3], PHP_URL_QUERY), $query);

        return parse_url(openCodeArguments($process)[3], PHP_URL_PATH) === '/api/session/ses_test/message'
            && $query === [
                'limit' => '25',
                'cursor' => 'older+/=&?',
            ];
    });
});

test('invalid conversation responses are rejected', function (string $output, string $exception) {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    Process::preventStrayProcesses();
    fakeOpenCode(fn () => Process::result(output: $output));

    expect(fn () => app(OpenCodeIntegration::class)->getConversation('ses_test'))->toThrow($exception);
})->with([
    'invalid JSON' => ['not JSON', JsonException::class],
    'non-object response' => ['null', UnexpectedValueException::class],
    'missing messages' => ['{"cursor":{}}', UnexpectedValueException::class],
    'invalid messages' => ['{"data":"invalid"}', UnexpectedValueException::class],
]);

test('a failed OpenCode command is reported when loading a conversation', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    Process::preventStrayProcesses();
    fakeOpenCode(fn () => Process::result(errorOutput: 'OpenCode unavailable', exitCode: 1));

    expect(fn () => app(OpenCodeIntegration::class)->getConversation('ses_test'))->toThrow(ProcessFailedException::class);
});

test('a new conversation is created in the selected directory with an optional title', function (array $arguments, array $body) {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    $response = [
        'data' => [
            'id' => 'ses_created',
            'title' => 'New conversation',
        ],
    ];
    Process::preventStrayProcesses();
    fakeOpenCode(fn () => Process::result(output: json_encode($response, JSON_THROW_ON_ERROR)));

    $conversation = app(OpenCodeIntegration::class)->newConversation(...$arguments);

    expect($conversation)->toBe($response);
    Process::assertRan(function (PendingProcess $process) use ($body) {
        return array_slice(openCodeArguments($process), 0, 5) === ['opencode', 'api', 'post', '/api/session', '--data']
            && json_decode(openCodeArguments($process)[5], true, flags: JSON_THROW_ON_ERROR) === $body;
    });
})->with([
    'default title' => [
        [
            'directory' => '/projects/My "App"',
        ],
        [
            'location' => [
                'directory' => '/projects/My "App"',
            ],
        ],
    ],
    'custom title' => [
        [
            'directory' => '/projects/escode',
            'title' => 'Fix "chat" & pagination\'s cursor',
        ],
        [
            'location' => [
                'directory' => '/projects/escode',
            ],
            'title' => 'Fix "chat" & pagination\'s cursor',
        ],
    ],
]);

test('invalid new conversation responses are rejected', function (string $output, string $exception) {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    Process::preventStrayProcesses();
    fakeOpenCode(fn () => Process::result(output: $output));

    expect(fn () => app(OpenCodeIntegration::class)->newConversation('/projects/escode'))->toThrow($exception);
})->with([
    'invalid JSON' => ['not JSON', JsonException::class],
    'non-object response' => ['null', UnexpectedValueException::class],
    'missing conversation' => ['{}', UnexpectedValueException::class],
    'missing conversation ID' => ['{"data":{}}', UnexpectedValueException::class],
    'invalid conversation ID' => ['{"data":{"id":42}}', UnexpectedValueException::class],
]);

test('a failed OpenCode command is reported when creating a conversation', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    Process::preventStrayProcesses();
    fakeOpenCode(fn () => Process::result(errorOutput: 'OpenCode unavailable', exitCode: 1));

    expect(fn () => app(OpenCodeIntegration::class)->newConversation('/projects/escode'))->toThrow(ProcessFailedException::class);
});
