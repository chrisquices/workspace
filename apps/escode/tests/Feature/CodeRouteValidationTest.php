<?php

use App\Integrations\OpenCodeIntegration;
use Illuminate\Support\Facades\Process;
use Mockery\MockInterface;

test('each code endpoint validates the route conversation before external operations', function (string $method, string $suffix) {
    Process::preventStrayProcesses();
    Process::fake();

    $this->json($method, '/code/not-a-session'.$suffix, [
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
        ->assertJsonValidationErrors([
            'conversationId' => 'The conversation id field format is invalid.',
        ]);

    Process::assertNothingRan();
})->with([
    'index' => ['GET', ''],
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

    $this->postJson('/code/ses_valid/messages/'.$messageId.'/'.$action, [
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

    $this->post('/code/ses_original/messages/msg_original-1/retry', [
        'conversationId' => 'ses_spoofed',
        'messageId' => 'msg_spoofed',
        'id' => 'msg_new-2',
    ])->assertRedirectToRoute('code.index', [
        'conversationId' => 'ses_original',
    ])->assertSessionHasNoErrors();
});

test('edit uses validated URL IDs and keeps the replacement content', function () {
    $model = [
        'id' => 'model',
        'providerID' => 'provider',
    ];
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) use ($model) {
        $mock->shouldReceive('editMessage')->once()->with('ses_original', 'msg_original-1', 'msg_new-2', 'Edited text', $model, []);
    });

    $this->post('/code/ses_original/messages/msg_original-1/edit', [
        'conversationId' => 'ses_spoofed',
        'messageId' => 'msg_spoofed',
        'id' => 'msg_new-2',
        'text' => 'Edited text',
        'model' => $model,
    ])->assertRedirectToRoute('code.index', [
        'conversationId' => 'ses_original',
    ])->assertSessionHasNoErrors();
});

test('browser validation redirects with errors before renaming', function () {
    Process::preventStrayProcesses();
    Process::fake();

    $this->from('/code')->patch('/code/invalid/title', [
        'title' => 'Title',
    ])
        ->assertRedirect('/code')
        ->assertSessionHasErrors([
            'conversationId' => 'The conversation id field format is invalid.',
        ]);

    Process::assertNothingRan();
});

test('valid conversation ID boundaries reach the rename operation', function (string $conversationId) {
    $this->mock(OpenCodeIntegration::class, function (MockInterface $mock) use ($conversationId) {
        $mock->shouldReceive('renameConversation')->once()->with($conversationId, 'Title');
    });

    $this->from('/code')->patch('/code/'.$conversationId.'/title', [
        'title' => 'Title',
    ])
        ->assertRedirect('/code')->assertSessionHasNoErrors();
})->with(['ses_a', 'ses_'.str_repeat('a', 251)]);
