<?php

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Process;

beforeEach(function () {
    $this->message = [
        'id' => 'msg_upload',
        'text' => 'Describe the attachment',
        'model' => [
            'id' => 'vision-model',
            'providerID' => 'provider',
        ],
    ];
});

test('a message attachment URL returns decoded media bytes', function () {
    fakeOpenCode(function (array $arguments) {
        expect($arguments[3])->toBe('/api/session/ses_image/message/msg_image');

        return Process::result(output: json_encode([
            'data' => [
                'id' => 'msg_image',
                'files' => [[
                    'mime' => 'image/png',
                    'data' => base64_encode('image bytes'),
                ]],
            ],
        ], JSON_THROW_ON_ERROR));
    });

    $response = $this->get('/agent/ses_image/messages/msg_image/files/0')
        ->assertOk()
        ->assertHeader('Content-Type', 'image/png')
        ->assertHeader('X-Content-Type-Options', 'nosniff');

    expect($response->getContent())->toBe('image bytes');
});

test('a missing message attachment returns 404', function () {
    fakeOpenCode(function (array $arguments) {
        expect($arguments[3])->toBe('/api/session/ses_image/message/msg_image');

        return Process::result(output: json_encode([
            'data' => [
                'id' => 'msg_image',
                'files' => [],
            ],
        ], JSON_THROW_ON_ERROR));
    });

    $this->get('/agent/ses_image/messages/msg_image/files/0')->assertNotFound();
});

test('active attachment formats are served as downloads', function () {
    fakeOpenCode(function () {
        return Process::result(output: json_encode([
            'data' => [
                'id' => 'msg_image',
                'files' => [[
                    'mime' => 'image/svg+xml',
                    'data' => base64_encode('<svg onload="alert(1)"/>'),
                ]],
            ],
        ], JSON_THROW_ON_ERROR));
    });

    $this->get('/agent/ses_image/messages/msg_image/files/0')
        ->assertOk()
        ->assertHeader('Content-Type', 'application/octet-stream')
        ->assertHeader('Content-Disposition', 'attachment')
        ->assertHeader('X-Content-Type-Options', 'nosniff');
});

test('messages upload originals to OpenCode using readable local URLs', function (bool $newConversation, string $text) {
    $file = UploadedFile::fake()->image('screen shot #1.png');
    $prompt = null;
    fakeOpenCode(function (array $arguments) use ($file, &$prompt) {
        $path = $arguments[3];

        if ($path === '/api/project') {
            return Process::result(output: json_encode([[
                'id' => 'project-test',
                'canonical' => '/projects/test',
            ]]));
        }
        if (str_starts_with($path, '/api/session?')) {
            return Process::result(output: '{"data":[]}');
        }
        if ($path === '/api/session') {
            return Process::result(output: '{"data":{"id":"ses_upload"}}');
        }
        if ($path === '/api/session/ses_upload/model') {
            return Process::result(output: '{}');
        }

        expect($path)->toBe('/api/session/ses_upload/prompt');
        $prompt = json_decode($arguments[5], true, flags: JSON_THROW_ON_ERROR);
        expect($prompt['files'])->toHaveCount(1);
        expect($prompt['files'][0]['uri'])->toStartWith('file:///');
        expect(file_get_contents($prompt['files'][0]['uri']))->toBe($file->getContent());

        return Process::result(output: '{}');
    });

    $this->post($newConversation ? '/agent' : '/agent/ses_upload/messages', [
        ...$this->message,
        'projectId' => 'project-test',
        'text' => $text,
        'files' => [$file],
    ])->assertOk()->assertExactJson([
        'conversationId' => 'ses_upload',
        'messageId' => 'msg_upload',
    ])
        ->assertHeaderMissing('Location');

    expect($prompt['text'])->toBe($text);
    expect($prompt['files'][0]['name'])->toBe('screen shot #1.png');
    Process::assertRanTimes(function (): bool {
        return true;
    }, $newConversation ? 5 : 2);
})->with([true, false])->with(['Describe the attachment', '']);

test('attachment validation runs before any OpenCode operation', function (string $case, string $field, string $message, string $route) {
    Process::preventStrayProcesses();
    Process::fake();
    $file = UploadedFile::fake()->image('image.png')->size(2);
    $files = [$file];

    switch ($case) {
        case 'type':
            $file = UploadedFile::fake()->createWithContent('image.png', 'This is text, not an image.');
            $files = [new UploadedFile($file->getPathname(), 'image.png', test: true)];
            break;
        case 'extension':
            $files = [UploadedFile::fake()->createWithContent('image.exe', $file->getContent())];
            break;
        case 'path':
            $files = ['file:///etc/passwd'];
            break;
        case 'object':
            $files = [[
                'uri' => 'file:///etc/passwd',
                'name' => 'image.png',
            ]];
            break;
        case 'size':
            config([
                'escode.agent.composer.attachmentsAllowedExtensions.maxSize' => 1024,
            ]);
            break;
        case 'count':
            config([
                'escode.agent.composer.attachmentsAllowedExtensions.maxFiles' => 1,
            ]);
            $files[] = UploadedFile::fake()->image('second.png');
            break;
        case 'multiple':
            config([
                'escode.agent.composer.attachmentsAllowedExtensions.multiple' => false,
            ]);
            $files[] = UploadedFile::fake()->image('second.png');
            break;
        case 'total':
            config([
                'escode.agent.composer.attachmentsAllowedExtensions.maxTotalSize' => 3072,
            ]);
            $files[] = UploadedFile::fake()->image('second.png')->size(2);
            break;
    }

    $this->postJson($route, [
        ...$this->message,
        'projectId' => 'project-test',
        'files' => $files,
    ])
        ->assertUnprocessable()->assertJsonValidationErrors([
            $field => $message,
        ]);

    Process::assertNothingRan();
})->with([
    'disguised file' => ['type', 'files.0', 'The files.0 field must be a file of type: jpg, jpeg, png, webp, avif, gif, mp4, mov, mp3, wav, ogg.'],
    'wrong extension' => ['extension', 'files.0', 'The files.0 field must have one of the following extensions: jpg, jpeg, png, webp, avif, gif, mp4, mov, mp3, wav, ogg.'],
    'client path' => ['path', 'files.0', 'The files.0 field must be a file.'],
    'client URI' => ['object', 'files.0', 'The files.0 field must be a file.'],
    'per-file limit' => ['size', 'files.0', 'The files.0 field must not be greater than 1 kilobytes.'],
    'file count' => ['count', 'files', 'The files field must not have more than 1 items.'],
    'single-file mode' => ['multiple', 'files', 'The files field must not have more than 1 items.'],
    'combined limit' => ['total', 'files', 'The attachments exceed the maximum total size.'],
])->with(['/agent', '/agent/ses_upload/messages', '/agent/ses_upload/messages/msg_original/edit']);

test('OpenCode upload failures return a message error instead of a successful send', function () {
    fakeOpenCode(function (array $arguments) {
        if ($arguments[3] === '/api/session/ses_upload/model') {
            return Process::result(output: '{}');
        }

        expect($arguments[3])->toBe('/api/session/ses_upload/prompt');

        return Process::result(errorOutput: 'Cannot read attachment', exitCode: 1);
    });

    $this->post('/agent/ses_upload/messages', [
        ...$this->message,
        'files' => [UploadedFile::fake()->image('image.png')],
    ])->assertStatus(502)->assertJsonValidationErrors([
        'text' => 'Unable to send your message. Please try again.',
    ]);

    Process::assertRanTimes(function (): bool {
        return true;
    }, 2);
});

test('editing preserves original attachments and adds the newly uploaded files', function () {
    $file = UploadedFile::fake()->image('new.png');
    $prompt = null;
    fakeOpenCode(function (array $arguments) use ($file, &$prompt) {
        $path = $arguments[3];

        if ($path === '/api/session/ses_upload/message?type=user&order=desc&limit=1') {
            return Process::result(output: '{"data":[{"id":"msg_original"}]}');
        }
        if ($path === '/api/session/ses_upload/message/msg_original') {
            return Process::result(output: json_encode([
                'data' => [
                    'type' => 'user',
                    'text' => 'Old text',
                    'files' => [[
                        'mime' => 'image/png',
                        'data' => 'b3JpZ2luYWw=',
                        'name' => 'original.png',
                    ]],
                ],
            ]));
        }
        if ($path === '/api/session/ses_upload/prompt') {
            $prompt = json_decode($arguments[5], true, flags: JSON_THROW_ON_ERROR);
            expect(file_get_contents($prompt['files'][1]['uri']))->toBe($file->getContent());
        } else {
            expect($path)->toBeIn(['/api/session/ses_upload/revert/stage', '/api/session/ses_upload/revert/commit', '/api/session/ses_upload/model']);
        }

        return Process::result(output: '{}');
    });

    $this->post('/agent/ses_upload/messages/msg_original/edit', [
        ...$this->message,
        'files' => [$file],
    ])->assertOk()->assertExactJson([
        'conversationId' => 'ses_upload',
        'messageId' => 'msg_upload',
    ])
        ->assertHeaderMissing('Location');

    expect($prompt['files'])->toHaveCount(2);
    expect($prompt['files'][0])->toBe([
        'name' => 'original.png',
        'uri' => 'data:image/png;base64,b3JpZ2luYWw=',
    ]);
    expect($prompt['files'][1]['name'])->toBe('new.png');
    expect($prompt['text'])->toBe('Describe the attachment');
    Process::assertRanTimes(function (): bool {
        return true;
    }, 6);
});
