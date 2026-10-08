<?php

use App\Integrations\OpenCodeIntegration;
use Mockery\MockInterface;

beforeEach(function () {
    $this->message = [
        'projectId' => 'project-selected',
        'id' => 'msg_first',
        'text' => 'Help with this project',
        'model' => [
            'id' => 'test-model',
            'providerID' => 'test-provider',
            'variant' => 'high',
        ],
    ];
    $this->projects = [
        [
            'id' => 'project-other',
            'canonical' => '/projects/other',
            'conversations' => [],
        ],
        [
            'id' => 'project-selected',
            'canonical' => '/projects/selected',
            'conversations' => [],
        ],
    ];
});

test('a first message creates a conversation in the selected project and returns its identifier as JSON', function () {
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) {
        $mock->shouldReceive('getProjects')->once()->andReturn($this->projects);
        $mock->shouldReceive('newConversation')->once()->with('/projects/selected')
            ->andReturn([
                'data' => [
                    'id' => 'ses_created',
                ],
            ]);
        $mock->shouldReceive('sendMessage')->once()
            ->with('ses_created', 'msg_first', $this->message['text'], $this->message['model'], []);
    });

    $this->post('/agent', $this->message)
        ->assertOk()->assertExactJson([
            'conversationId' => 'ses_created',
            'messageId' => 'msg_first',
        ])
        ->assertHeaderMissing('Location')
        ->assertSessionMissing('agent.pending.'.hash('sha256', 'project-selected:msg_first'));
});

test('a new conversation validates the project and first message before contacting OpenCode', function (string $field) {
    $this->mock(OpenCodeIntegration::class);
    unset($this->message[$field]);

    $this->post('/agent', $this->message)
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);
})->with(['projectId', 'id', 'text', 'model']);

test('an unavailable project cannot create a conversation', function () {
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) {
        $mock->shouldReceive('getProjects')->once()->andReturn([]);
    });

    $this->post('/agent', $this->message)
        ->assertUnprocessable()
        ->assertJsonValidationErrors('projectId');
});

test('conversation creation failures return an inline message error', function () {
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) {
        $mock->shouldReceive('getProjects')->once()->andReturn($this->projects);
        $mock->shouldReceive('newConversation')->once()->with('/projects/selected')
            ->andThrow(new RuntimeException('OpenCode is unavailable.'));
    });

    $this->post('/agent', $this->message)
        ->assertStatus(502)
        ->assertJsonValidationErrors('text');
});

test('retrying a failed first message reuses the conversation already created', function () {
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) {
        $mock->shouldReceive('getProjects')->twice()->andReturn($this->projects);
        $mock->shouldReceive('newConversation')->once()->with('/projects/selected')
            ->andReturn([
                'data' => [
                    'id' => 'ses_created',
                ],
            ]);
        $mock->shouldReceive('sendMessage')->once()->ordered()
            ->with('ses_created', 'msg_first', $this->message['text'], $this->message['model'], [])
            ->andThrow(new RuntimeException('Prompt failed.'));
        $mock->shouldReceive('sendMessage')->once()->ordered()
            ->with('ses_created', 'msg_first', $this->message['text'], $this->message['model'], []);
    });

    $this->post('/agent', $this->message)
        ->assertStatus(502)
        ->assertJsonValidationErrors('text');

    $this->post('/agent', $this->message)
        ->assertOk()->assertExactJson([
            'conversationId' => 'ses_created',
            'messageId' => 'msg_first',
        ]);
});

test('an existing conversation can still receive messages without selecting a project', function () {
    unset($this->message['projectId']);
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) {
        $mock->shouldReceive('sendMessage')->once()
            ->with('ses_existing', 'msg_first', $this->message['text'], $this->message['model'], []);
    });

    $this->post('/agent/ses_existing/messages', $this->message)
        ->assertOk()->assertExactJson([
            'conversationId' => 'ses_existing',
            'messageId' => 'msg_first',
        ])
        ->assertHeaderMissing('Location');
});
