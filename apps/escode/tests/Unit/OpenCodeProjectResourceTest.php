<?php

use App\Http\Resources\OpenCode\ProjectResource;
use Illuminate\Http\Request;

test('OpenCode projects expose only project and conversation list fields', function () {
    $project = [
        'id' => 'project-workspace',
        'name' => 'Workspace',
        'canonical' => '/projects/workspace',
        'vcs' => 'git',
        'time' => [
            'created' => 100,
            'updated' => 200,
            'active' => 300,
        ],
        'sandboxes' => ['/projects/workspace-sandbox'],
        'conversations' => [
            [
                'id' => 'ses_test',
                'projectID' => 'project-workspace',
                'title' => 'Greeting',
                'time' => [
                    'created' => 100,
                    'updated' => 200,
                    'idle' => 300,
                    'viewed' => 400,
                ],
                'outcome' => 'succeeded',
                'agent' => 'build',
                'model' => [
                    'id' => 'test-model',
                    'providerID' => 'test-provider',
                ],
                'cost' => 0.01,
                'tokens' => [
                    'input' => 100,
                    'output' => 50,
                ],
                'subpath' => 'apps/escode',
                'location' => [
                    'directory' => '/projects/workspace/apps/escode',
                ],
            ],
        ],
    ];

    expect((new ProjectResource($project))->resolve(new Request))->toBe([
        'id' => 'project-workspace',
        'name' => 'workspace',
        'canonical' => '/projects/workspace',
        'conversations' => [
            [
                'id' => 'ses_test',
                'title' => 'Greeting',
                'updatedAt' => 200,
                'outcome' => 'succeeded',
            ],
        ],
    ]);
});

test('OpenCode project resources include attributes only when supplied', function (array $project, array $expected) {
    expect((new ProjectResource($project))->resolve(new Request))->toBe($expected);
})->with([
    'folder name without an upstream name' => [
        [
            'canonical' => '/projects/workspace',
        ],
        [
            'name' => 'workspace',
            'canonical' => '/projects/workspace',
        ],
    ],
    'trailing directory separator' => [
        [
            'canonical' => '/projects/workspace/',
        ],
        [
            'name' => 'workspace',
            'canonical' => '/projects/workspace/',
        ],
    ],
    'Windows directory separators' => [
        [
            'canonical' => 'C:\\projects\\workspace',
        ],
        [
            'name' => 'workspace',
            'canonical' => 'C:\\projects\\workspace',
        ],
    ],
    'missing optional fields and conversations' => [
        [
            'id' => 'project-workspace',
        ],
        [
            'id' => 'project-workspace',
        ],
    ],
    'empty conversation list' => [
        [
            'id' => 'project-workspace',
            'conversations' => [],
        ],
        [
            'id' => 'project-workspace',
            'conversations' => [],
        ],
    ],
    'missing nested update time' => [
        [
            'conversations' => [
                [
                    'id' => 'ses_test',
                    'time' => [
                        'created' => 100,
                    ],
                ],
            ],
        ],
        [
            'conversations' => [
                [
                    'id' => 'ses_test',
                ],
            ],
        ],
    ],
    'explicit null and empty values' => [
        [
            'conversations' => [
                [
                    'id' => 'ses_test',
                    'title' => '',
                    'time' => [
                        'updated' => 0,
                    ],
                    'outcome' => null,
                ],
            ],
        ],
        [
            'conversations' => [
                [
                    'id' => 'ses_test',
                    'title' => '',
                    'updatedAt' => 0,
                    'outcome' => null,
                ],
            ],
        ],
    ],
]);
