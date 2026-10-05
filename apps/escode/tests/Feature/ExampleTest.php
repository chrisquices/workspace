<?php

use App\Models\PreferredModel;
use Illuminate\Support\Facades\Process;
use Inertia\Testing\AssertableInertia as Assert;

test('the app opens without an account', function () {
    config([
        'services.opencode.binary' => 'opencode',
    ]);
    $preferredModel = PreferredModel::create([
        'provider_id' => 'openrouter',
        'model_id' => 'openai/gpt-6-luna',
        'name' => 'GPT-6 Luna',
    ]);

    $projects = [
        [
            'id' => 'project-workspace',
            'canonical' => '/projects/workspace',
            'name' => 'Workspace',
        ],
        [
            'id' => 'project-sandbox',
            'canonical' => '/projects/sandbox',
        ],
    ];
    $conversations = array_map(fn (int $updated) => [
        'id' => 'session-'.$updated,
        'projectID' => 'project-workspace',
        'title' => 'Conversation '.$updated,
        'time' => [
            'updated' => $updated,
        ],
    ], range(12, 1));

    Process::preventStrayProcesses();
    fakeOpenCode(function (array $arguments) use ($projects, $conversations) {
        $response = match ($arguments[3]) {
            '/api/project' => $projects,
            '/api/model' => [
                'data' => [
                    [
                        'id' => 'openai/gpt-6-luna',
                        'providerID' => 'openrouter',
                        'cost' => [
                            [
                                'input' => 0.1,
                                'output' => 0.5,
                            ],
                        ],
                        'enabled' => true,
                        'settings' => [
                            'baseURL' => 'https://example.test/api',
                        ],
                    ],
                ],
            ],
            '/api/session?parentID=null&project=project-workspace&limit=10&order=desc' => [
                'data' => array_slice($conversations, 0, 10),
                'cursor' => [
                    'next' => 'older+/=&?',
                ],
            ],
            '/api/session?parentID=null&project=project-workspace&cursor=older%2B%2F%3D%26%3F&limit=10' => [
                'data' => array_slice($conversations, 10),
                'cursor' => [
                    'next' => null,
                ],
            ],
            '/api/session?parentID=null&project=project-sandbox&limit=10&order=desc' => [
                'data' => [],
            ],
        };

        return Process::result(output: json_encode($response, JSON_THROW_ON_ERROR));
    });

    $this->get(route('code.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('code/Index')
            ->where('preferredModels', [
                [
                    'id' => $preferredModel->id,
                    'providerId' => 'openrouter',
                    'modelId' => 'openai/gpt-6-luna',
                    'name' => 'GPT-6 Luna',
                    'metadata' => [
                        'cost' => [
                            [
                                'input' => 0.1,
                                'inputFormatted' => '$0.1',
                                'output' => 0.5,
                                'outputFormatted' => '$0.5',
                            ],
                        ],
                        'limit' => null,
                        'capabilities' => null,
                        'variants' => [],
                        'variantsFormatted' => [],
                        'status' => null,
                        'statusFormatted' => null,
                        'enabled' => true,
                    ],
                ],
            ])
            ->where('projects', [
                [
                    ...$projects[0],
                    'name' => 'workspace',
                    'conversations' => array_map(fn (array $conversation) => [
                        'id' => $conversation['id'],
                        'title' => $conversation['title'],
                        'isPinned' => false,
                        'updatedAt' => $conversation['time']['updated'],
                    ], $conversations),
                ],
                [
                    ...$projects[1],
                    'name' => 'sandbox',
                    'conversations' => [],
                ],
            ])
            ->where('conversation', null)
            ->where('activeProjectId', null)
            ->where('activeConversationId', null)
            ->missing('selectedConversation')
            ->missing('auth')
            ->missing('sidebarOpen'));
});

test('the retired terminal page is unavailable', function () {
    $this->get('/terminal')->assertNotFound();
});

test('starter kit endpoints are unavailable', function (string $method, string $uri) {
    $this->call($method, $uri)->assertNotFound();
})->with([
    'login page' => ['GET', '/login'],
    'login submission' => ['POST', '/login'],
    'registration' => ['GET', '/register'],
    'logout' => ['POST', '/logout'],
    'forgot password page' => ['GET', '/forgot-password'],
    'password reset email' => ['POST', '/forgot-password'],
    'password reset page' => ['GET', '/reset-password/token'],
    'password reset submission' => ['POST', '/reset-password'],
    'password confirmation' => ['GET', '/user/confirm-password'],
    'two-factor challenge' => ['GET', '/two-factor-challenge'],
    'dashboard' => ['GET', '/dashboard'],
    'profile' => ['GET', '/settings/profile'],
    'profile update' => ['PATCH', '/settings/profile'],
    'account deletion' => ['DELETE', '/settings/profile'],
    'security' => ['GET', '/settings/security'],
    'password update' => ['PUT', '/settings/password'],
    'appearance' => ['GET', '/settings/appearance'],
]);
