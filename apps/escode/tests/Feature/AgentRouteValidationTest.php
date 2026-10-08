<?php

use App\Integrations\OpenCodeIntegration;
use Illuminate\Support\Facades\Process;
use Mockery\MockInterface;

test('agent data endpoints return JSON validation errors without content negotiation', function (string $method, string $suffix) {
    Process::preventStrayProcesses();
    Process::fake();

    $this->call($method, '/agent/not-a-session'.$suffix, [
        'conversationId' => 'ses_spoofed',
        'messageId' => 'msg_spoofed',
        'id' => 'msg_new',
        'title' => 'New title',
        'text' => 'Message',
        'path' => 'app.php',
        'model' => [
            'id' => 'model',
            'providerID' => 'provider',
        ],
    ])->assertUnprocessable()
        ->assertHeader('Content-Type', 'application/json')
        ->assertHeaderMissing('Location')
        ->assertJsonValidationErrors([
            'conversationId' => 'The conversation id field format is invalid.',
        ]);

    Process::assertNothingRan();
})->with([
    'conversation' => ['GET', ''],
    'changes' => ['GET', '/changes'],
    'stage' => ['POST', '/stage'],
    'unstage' => ['POST', '/unstage'],
    'editor' => ['POST', '/editor'],
    'rename' => ['PATCH', '/title'],
    'send' => ['POST', '/messages'],
    'retry' => ['POST', '/messages/msg_original/retry'],
    'edit' => ['POST', '/messages/msg_original/edit'],
]);

test('message actions reject invalid route message IDs despite a valid body override', function (string $action, string $messageId, string $message) {
    Process::preventStrayProcesses();
    Process::fake();

    $this->postJson('/agent/ses_valid/messages/'.$messageId.'/'.$action, [
        'messageId' => 'msg_spoofed',
        'id' => 'msg_new',
        'text' => 'Message',
        'model' => [
            'id' => 'model',
            'providerID' => 'provider',
        ],
    ])->assertUnprocessable()->assertJsonValidationErrors([
        'messageId' => $message,
    ]);

    Process::assertNothingRan();
})->with(['retry', 'edit'])->with([
    'wrong prefix' => ['ses_wrong', 'The message id field format is invalid.'],
    'no suffix' => ['msg_', 'The message id field format is invalid.'],
    'invalid character' => ['msg_bad!', 'The message id field format is invalid.'],
    'too long' => ['msg_'.str_repeat('a', 252), 'The message id field must not be greater than 255 characters.'],
]);

test('retry uses validated URL IDs and keeps the new message ID from the body', function () {
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) {
        $mock->shouldReceive('retryMessage')->once()->with('ses_original', 'msg_original-1', 'msg_new-2');
    });

    $this->post('/agent/ses_original/messages/msg_original-1/retry', [
        'conversationId' => 'ses_spoofed',
        'messageId' => 'msg_spoofed',
        'id' => 'msg_new-2',
    ])->assertOk()->assertExactJson([
        'conversationId' => 'ses_original',
        'messageId' => 'msg_new-2',
    ])->assertHeaderMissing('Location');
});

test('edit uses validated URL IDs and keeps the replacement content', function () {
    $model = [
        'id' => 'model',
        'providerID' => 'provider',
    ];
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) use ($model) {
        $mock->shouldReceive('editMessage')->once()->with('ses_original', 'msg_original-1', 'msg_new-2', 'Edited text', $model, []);
    });

    $this->post('/agent/ses_original/messages/msg_original-1/edit', [
        'conversationId' => 'ses_spoofed',
        'messageId' => 'msg_spoofed',
        'id' => 'msg_new-2',
        'text' => 'Edited text',
        'model' => $model,
    ])->assertOk()->assertExactJson([
        'conversationId' => 'ses_original',
        'messageId' => 'msg_new-2',
    ])->assertHeaderMissing('Location');
});

test('validation returns JSON errors without an Accept header before renaming', function () {
    Process::preventStrayProcesses();
    Process::fake();

    $this->patch('/agent/invalid/title', [
        'title' => 'Title',
    ])
        ->assertUnprocessable()
        ->assertHeaderMissing('Location')
        ->assertJsonValidationErrors([
            'conversationId' => 'The conversation id field format is invalid.',
        ]);

    Process::assertNothingRan();
});

test('valid conversation ID boundaries reach the rename operation', function (string $conversationId) {
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) use ($conversationId) {
        $mock->shouldReceive('renameConversation')->once()->with($conversationId, 'Title');
    });

    $this->patch('/agent/'.$conversationId.'/title', [
        'title' => 'Title',
    ])
        ->assertOk()->assertExactJson([
            'conversationId' => $conversationId,
            'title' => 'Title',
        ])->assertHeaderMissing('Location');
})->with(['ses_a', 'ses_'.str_repeat('a', 251)]);
