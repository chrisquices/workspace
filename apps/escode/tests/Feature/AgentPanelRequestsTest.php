<?php

use App\Integrations\OpenCodeIntegration;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Exceptions;
use Mockery\MockInterface;

test('a panel loads only its requested conversation and validated pagination as JSON', function () {
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) {
        $mock->shouldReceive('getConversation')->once()->with('ses_panel', 'older', 25)->andReturn([
            'data' => [
                [
                    'id' => 'msg_panel',
                    'type' => 'user',
                    'time' => [
                        'created' => 1000,
                    ],
                    'text' => 'Panel message',
                    'files' => [[
                        'name' => 'panel.png',
                        'mime' => 'image/png',
                        'data' => 'c2VjcmV0LWltYWdlLWRhdGE=',
                    ]],
                ],
            ],
        ]);
        $mock->shouldReceive('getConversationMetadata')->once()->with('ses_panel')->andReturn([
            'id' => 'ses_panel',
            'projectID' => 'project-panel',
        ]);
        $mock->shouldReceive('isConversationActive')->once()->with('ses_panel')->andReturn(false);
        $mock->shouldReceive('getPermissions')->once()->with('ses_panel')->andReturn([]);
        $mock->shouldReceive('getForms')->once()->with('ses_panel')->andReturn([]);
    });

    $this->getJson('/agent/ses_panel?cursor=older&limit=25')
        ->assertOk()
        ->assertJsonPath('conversationId', 'ses_panel')
        ->assertJsonPath('projectId', 'project-panel')
        ->assertJsonPath('conversation.data.turns.0.user.text', 'Panel message')
        ->assertJsonPath('conversation.data.turns.0.user.files.0.url', '/agent/ses_panel/messages/msg_panel/files/0')
        ->assertDontSee('c2VjcmV0LWltYWdlLWRhdGE=')
        ->assertJsonMissingPath('projects')
        ->assertJsonMissingPath('preferredModels')
        ->assertHeaderMissing('X-Inertia');
});

test('shared sidebar metadata is returned without loading either panel or models', function () {
    $this->mock(OpenCodeIntegration::class)->shouldReceive('getProjects')->once()->andReturn([
        [
            'id' => 'project-panel',
            'canonical' => '/projects/panel',
            'conversations' => [
                [
                    'id' => 'ses_existing',
                    'title' => 'Renamed',
                ],
                [
                    'id' => 'ses_created',
                    'title' => 'New chat',
                ],
            ],
        ],
    ]);

    $this->get('/agent/projects')->assertOk()->assertExactJson([
        'projects' => [
            [
                'id' => 'project-panel',
                'name' => 'panel',
                'canonical' => '/projects/panel',
                'conversations' => [
                    [
                        'id' => 'ses_existing',
                        'title' => 'Renamed',
                    ],
                    [
                        'id' => 'ses_created',
                        'title' => 'New chat',
                    ],
                ],
            ],
        ],
    ]);
});

test('a failed conversation read returns 502 JSON without redirecting either panel', function () {
    Exceptions::fake();
    $this->mock(OpenCodeIntegration::class)->shouldReceive('getConversation')->once()->with('ses_panel', null, 50)
        ->andThrow(new RuntimeException('OpenCode unavailable'));

    $this->getJson('/agent/ses_panel')->assertStatus(502)
        ->assertJsonPath('message', 'Unable to load the conversation. Please try again.');

    Exceptions::assertReported(RuntimeException::class);
});

test('JSON reads ignore stale Inertia page headers', function (string $url) {
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) use ($url) {
        if ($url === '/agent/projects') {
            $mock->shouldReceive('getProjects')->once()->andReturn([]);

            return;
        }

        $mock->shouldReceive('getConversation')->once()->with('ses_panel', null, 50)->andReturn([
            'data' => [],
        ]);
        $mock->shouldReceive('getConversationMetadata')->once()->with('ses_panel')->andReturn([
            'id' => 'ses_panel',
            'projectID' => 'project-panel',
        ]);
        $mock->shouldReceive('isConversationActive')->once()->with('ses_panel')->andReturn(false);
        $mock->shouldReceive('getPermissions')->once()->with('ses_panel')->andReturn([]);
        $mock->shouldReceive('getForms')->once()->with('ses_panel')->andReturn([]);
    });

    $this->withHeaders([
        'X-Inertia' => 'true',
        'X-Inertia-Version' => 'stale-page-version',
    ])->get($url)->assertOk()
        ->assertHeader('Content-Type', 'application/json')
        ->assertHeaderMissing('X-Inertia')
        ->assertHeaderMissing('X-Inertia-Location')
        ->assertHeaderMissing('Location');
})->with(['/agent/projects', '/agent/ses_panel']);

test('a failed metadata read returns JSON without an Accept header', function () {
    Exceptions::fake();
    $this->mock(OpenCodeIntegration::class)->shouldReceive('getProjects')->once()
        ->andThrow(new RuntimeException('OpenCode unavailable'));

    $this->get('/agent/projects')->assertStatus(502)
        ->assertExactJson([
            'message' => 'Unable to load the projects. Please try again.',
        ])
        ->assertHeaderMissing('Location');

    Exceptions::assertReported(RuntimeException::class);
});

test('panel message responses identify their own conversation and never redirect', function () {
    $model = [
        'id' => 'model',
        'providerID' => 'provider',
    ];
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) use ($model) {
        $mock->shouldReceive('sendMessage')->once()->with('ses_left', 'msg_left', 'Left message', $model, []);
        $mock->shouldReceive('sendMessage')->once()->with('ses_right', 'msg_right', 'Right message', $model, []);
    });

    foreach (['left', 'right'] as $panel) {
        $this->postJson('/agent/ses_'.$panel.'/messages', [
            'id' => 'msg_'.$panel,
            'text' => ucfirst($panel).' message',
            'model' => $model,
            'conversationId' => 'ses_ignored',
        ])->assertOk()->assertExactJson([
            'conversationId' => 'ses_'.$panel,
            'messageId' => 'msg_'.$panel,
        ])->assertHeaderMissing('Location');
    }
});

test('a new panel chat is created in its selected project and returned as JSON', function () {
    $model = [
        'id' => 'model',
        'providerID' => 'provider',
    ];
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) use ($model) {
        $mock->shouldReceive('getProjects')->once()->andReturn([
            [
                'id' => 'project-right',
                'canonical' => '/projects/right',
                'conversations' => [],
            ],
        ]);
        $mock->shouldReceive('newConversation')->once()->with('/projects/right')->andReturn([
            'data' => [
                'id' => 'ses_created',
            ],
        ]);
        $mock->shouldReceive('sendMessage')->once()->with('ses_created', 'msg_first', 'First', $model, []);
    });

    $this->postJson('/agent', [
        'projectId' => 'project-right',
        'id' => 'msg_first',
        'text' => 'First',
        'model' => $model,
    ])
        ->assertOk()->assertExactJson([
            'conversationId' => 'ses_created',
            'messageId' => 'msg_first',
        ])
        ->assertSessionMissing('agent.pending.'.hash('sha256', 'project-right:msg_first'));
});

test('first-send failure returns the created conversation for a retry without another creation', function () {
    Exceptions::fake();
    $model = [
        'id' => 'model',
        'providerID' => 'provider',
    ];
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) use ($model) {
        $mock->shouldReceive('getProjects')->once()->andReturn([
            [
                'id' => 'project-right',
                'canonical' => '/projects/right',
                'conversations' => [],
            ],
        ]);
        $mock->shouldReceive('newConversation')->once()->with('/projects/right')->andReturn([
            'data' => [
                'id' => 'ses_created',
            ],
        ]);
        $mock->shouldReceive('sendMessage')->once()->with('ses_created', 'msg_first', 'First', $model, [])
            ->andThrow(new RuntimeException('Send unavailable'));
        $mock->shouldReceive('sendMessage')->once()->with('ses_created', 'msg_first', 'First', $model, []);
    });
    $message = [
        'projectId' => 'project-right',
        'id' => 'msg_first',
        'text' => 'First',
        'model' => $model,
    ];

    $this->postJson('/agent', $message)->assertStatus(502)
        ->assertJsonPath('conversationId', 'ses_created')
        ->assertJsonPath('errors.text.0', 'Unable to send your message. Please try again.');
    $this->postJson('/agent/ses_created/messages', $message)->assertOk()
        ->assertExactJson([
            'conversationId' => 'ses_created',
            'messageId' => 'msg_first',
        ]);

    Exceptions::assertReported(RuntimeException::class);
});

test('creation failure returns 502 with no conversation to assign', function () {
    Exceptions::fake();
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) {
        $mock->shouldReceive('getProjects')->once()->andReturn([
            [
                'id' => 'project-right',
                'canonical' => '/projects/right',
                'conversations' => [],
            ],
        ]);
        $mock->shouldReceive('newConversation')->once()->with('/projects/right')->andThrow(new RuntimeException('Create unavailable'));
    });

    $this->postJson('/agent', [
        'projectId' => 'project-right',
        'id' => 'msg_first',
        'text' => 'First',
        'model' => [
            'id' => 'model',
            'providerID' => 'provider',
        ],
    ])->assertStatus(502)->assertJsonPath('conversationId', null);

    Exceptions::assertReported(RuntimeException::class);
});

test('editing returns the new message identifier only for the route conversation', function () {
    $model = [
        'id' => 'model',
        'providerID' => 'provider',
    ];
    $this->mock(OpenCodeIntegration::class)->shouldReceive('editMessage')->once()
        ->with('ses_left', 'msg_original', 'msg_edited', 'Edited', $model, []);

    $this->postJson('/agent/ses_left/messages/msg_original/edit', [
        'id' => 'msg_edited',
        'text' => 'Edited',
        'model' => $model,
        'conversationId' => 'ses_right',
        'messageId' => 'msg_other',
    ])->assertOk()->assertExactJson([
        'conversationId' => 'ses_left',
        'messageId' => 'msg_edited',
    ]);
});

test('retry returns the new message identifier only for the route conversation', function () {
    $this->mock(OpenCodeIntegration::class)->shouldReceive('retryMessage')->once()
        ->with('ses_right', 'msg_original', 'msg_retried');

    $this->postJson('/agent/ses_right/messages/msg_original/retry', [
        'id' => 'msg_retried',
        'conversationId' => 'ses_left',
        'messageId' => 'msg_other',
    ])->assertOk()->assertExactJson([
        'conversationId' => 'ses_right',
        'messageId' => 'msg_retried',
    ]);
});

test('edit and retry failures return local validation errors with no redirect', function (string $action, string $method, string $field, string $message) {
    Exceptions::fake();
    $this->mock(OpenCodeIntegration::class)->shouldReceive($method)->once()->andThrow(new RuntimeException('Busy'));

    $this->postJson('/agent/ses_panel/messages/msg_original/'.$action, [
        'id' => 'msg_new',
        'text' => 'New',
        'model' => [
            'id' => 'model',
            'providerID' => 'provider',
        ],
    ])->assertUnprocessable()->assertJsonValidationErrors([
        $field => $message,
    ])->assertHeaderMissing('Location');

    Exceptions::assertReported(RuntimeException::class);
})->with([
    'edit' => ['edit', 'editMessage', 'text', 'Unable to edit your message. Only the latest message can be edited while the agent is idle.'],
    'retry' => ['retry', 'retryMessage', 'id', 'Unable to retry your message. Please try again.'],
]);

test('panel actions still validate before calling OpenCode', function (string $url, array $fields) {
    $this->mock(OpenCodeIntegration::class);

    $this->postJson($url, [])->assertUnprocessable()->assertJsonValidationErrors($fields)->assertHeaderMissing('Location');
})->with([
    'new' => ['/agent', ['projectId', 'id', 'text', 'model']],
    'send' => ['/agent/ses_panel/messages', ['id', 'text', 'model']],
    'edit' => ['/agent/ses_panel/messages/msg_original/edit', ['id', 'text', 'model']],
    'retry' => ['/agent/ses_panel/messages/msg_original/retry', ['id']],
]);

test('JSON message requests preserve file uploads through the existing service', function () {
    $file = UploadedFile::fake()->image('panel.png');
    $this->mock(OpenCodeIntegration::class)->shouldReceive('sendMessage')->once()->withArgs(function (string $conversationId, string $id, string $text, array $model, array $files) use ($file): bool {
        return $conversationId === 'ses_upload' && $id === 'msg_upload' && $text === ''
            && $model === [
                'id' => 'model',
                'providerID' => 'provider',
            ]
            && count($files) === 1 && $files[0]['name'] === 'panel.png'
            && file_get_contents($files[0]['uri']) === $file->getContent();
    });

    $this->post('/agent/ses_upload/messages', [
        'id' => 'msg_upload',
        'files' => [$file],
        'model' => [
            'id' => 'model',
            'providerID' => 'provider',
        ],
    ], [
        'Accept' => 'application/json',
    ])->assertOk()->assertExactJson([
        'conversationId' => 'ses_upload',
        'messageId' => 'msg_upload',
    ]);
});

test('rename actions return metadata changes without redirecting either chat', function () {
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) {
        $mock->shouldReceive('renameConversation')->once()->with('ses_sidebar', 'Renamed');
    });

    $this->patchJson('/agent/ses_sidebar/title', [
        'title' => 'Renamed',
    ])->assertOk()
        ->assertExactJson([
            'conversationId' => 'ses_sidebar',
            'title' => 'Renamed',
        ]);
});

test('removed pin endpoints are unavailable', function () {
    $this->postJson('/pinned-conversations', [
        'conversationId' => 'ses_sidebar',
    ])->assertNotFound();

    $this->deleteJson('/pinned-conversations', [
        'conversationId' => 'ses_sidebar',
    ])->assertNotFound();
});
