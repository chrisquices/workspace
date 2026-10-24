<?php

use App\Models\File;
use App\Services\FileService;
use Database\Factories\UserFactory;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    Queue::fake();
    $this->disk = Storage::fake('local');
    $this->user = UserFactory::new()->create();
    $this->clientId = bin2hex(random_bytes(16));
    $this->source = UploadedFile::fake()->createWithContent('photo.png', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jC0YAAAAASUVORK5CYII='));
    $this->upload = new UploadedFile($this->source->getPathname(), 'photo.png', 'image/png', UPLOAD_ERR_OK, true);
});

test('guests cannot upload files', function () {
    $this->post(route('uploads.store'), ['file' => $this->upload, 'clientId' => $this->clientId])
        ->assertRedirect(route('login'));

    $this->assertDatabaseCount('files', 0);
    expect($this->disk->allFiles())->toBe([]);
});

test('uploads store originals for the authenticated user and redirect back', function () {
    $otherUser = UserFactory::new()->create();

    $this->actingAs($this->user)->from(route('library.index'))
        ->withHeaders(['X-Inertia' => 'true'])
        ->post(route('uploads.store'), [
            'file' => $this->upload,
            'user_id' => $otherUser->id,
            'size' => 1,
            'mime_type' => 'video/mp4',
            'path' => '../../overwritten.png',
            'clientId' => $this->clientId,
            'relativePath' => 'album/photo.png',
        ])->assertRedirect(route('library.index'))->assertSessionHasNoErrors();

    $file = File::sole();
    expect($file->user_id)->toBe($this->user->id)
        ->and($file->name)->toBe('photo.png')
        ->and($file->size)->toBe(filesize($this->source->getPathname()))
        ->and($file->mime_type)->toBe('image/png')
        ->and($file->path)->toStartWith('users/'.$this->user->id.'/files/');
    $this->disk->assertExists($file->path);
});

test('invalid uploads return a file error without storing anything', function (string $scenario) {
    $data = match ($scenario) {
        'missing file' => [],
        'text instead of file' => ['file' => 'photo.png'],
        'multiple files' => ['file' => [$this->upload]],
        'unsupported extension' => ['file' => new UploadedFile($this->source->getPathname(), 'photo.txt', 'image/png', UPLOAD_ERR_OK, true)],
        'unsupported content' => ['file' => UploadedFile::fake()->create('photo.png', 1, 'application/pdf')],
        'incomplete upload' => ['file' => new UploadedFile($this->source->getPathname(), 'photo.png', 'image/png', UPLOAD_ERR_PARTIAL, true)],
    };

    $this->actingAs($this->user)->from(route('library.index'))
        ->post(route('uploads.store'), [...$data, 'clientId' => $this->clientId])
        ->assertRedirect(route('library.index'))->assertSessionHasErrors('file');

    $this->assertDatabaseCount('files', 0);
    expect($this->disk->allFiles())->toBe([]);
})->with(['missing file', 'text instead of file', 'multiple files', 'unsupported extension', 'unsupported content', 'incomplete upload']);

test('renaming text to an image and claiming an image MIME type does not bypass validation', function () {
    $source = UploadedFile::fake()->createWithContent('source.txt', 'This is plain text, not an image.');
    $upload = new UploadedFile($source->getPathname(), 'photo.png', 'image/png', UPLOAD_ERR_OK, true);

    $this->actingAs($this->user)->from(route('library.index'))
        ->post(route('uploads.store'), ['file' => $upload, 'clientId' => $this->clientId])
        ->assertRedirect(route('library.index'))
        ->assertSessionHasErrors(['file' => 'This file type is not supported.']);

    $this->assertDatabaseCount('files', 0);
    expect($this->disk->allFiles())->toBe([]);
});

test('supported formats and MIME aliases pass upload validation', function (string $extension, string $mimeType) {
    $upload = UploadedFile::fake()->create('media.'.$extension, 1, $mimeType);

    $this->actingAs($this->user)->from(route('library.index'))
        ->post(route('uploads.store'), ['file' => $upload, 'clientId' => $this->clientId])
        ->assertRedirect(route('library.index'))->assertSessionHasNoErrors();

    $this->assertDatabaseCount('files', 1);
})->with([
    ['jpg', 'image/jpeg'],
    ['jpeg', 'image/jpeg'],
    ['PNG', 'image/png'],
    ['webp', 'image/webp'],
    ['gif', 'image/gif'],
    ['mp4', 'video/mp4'],
    ['mp4', 'application/mp4'],
    ['mov', 'video/quicktime'],
    ['mp3', 'audio/mpeg'],
    ['wav', 'audio/wav'],
    ['wav', 'audio/x-wav'],
    ['ogg', 'audio/ogg'],
    ['ogg', 'audio/x-vorbis+ogg'],
]);

test('the upload size limit accepts the configured size and rejects one byte more', function (int $maxSize, int $extraBytes, string $message) {
    config(['uploads.max_size' => $maxSize]);
    ftruncate($this->source->tempFile, $maxSize + $extraBytes);
    clearstatcache(true, $this->source->getPathname());

    $response = $this->actingAs($this->user)->from(route('library.index'))
        ->post(route('uploads.store'), ['file' => $this->upload, 'clientId' => $this->clientId]);

    $response->assertRedirect(route('library.index'));

    if ($extraBytes === 0) {
        $response->assertSessionHasNoErrors();
        $this->assertDatabaseCount('files', 1);
    } else {
        $response->assertSessionHasErrors(['file' => $message]);
        $this->assertDatabaseCount('files', 0);
        expect($this->disk->allFiles())->toBe([]);
    }
})->with([
    [512 * 1024 * 1024, 0, 'The file must be 512 MiB or smaller.'],
    [512 * 1024 * 1024, 1, 'The file must be 512 MiB or smaller.'],
    [2 * 1024 * 1024, 0, 'The file must be 2 MiB or smaller.'],
    [2 * 1024 * 1024, 1, 'The file must be 2 MiB or smaller.'],
]);

test('configured extensions control both filename and content validation', function () {
    config(['uploads.extensions' => ['txt']]);
    $this->actingAs($this->user)->from(route('library.index'));

    $this->post(route('uploads.store'), ['file' => $this->upload, 'clientId' => $this->clientId])
        ->assertSessionHasErrors(['file' => 'This file extension is not supported.']);

    $renamed = new UploadedFile($this->source->getPathname(), 'photo.txt', 'text/plain', UPLOAD_ERR_OK, true);
    $this->post(route('uploads.store'), ['file' => $renamed, 'clientId' => $this->clientId])
        ->assertSessionHasErrors(['file' => 'This file type is not supported.']);
    $this->assertDatabaseCount('files', 0);

    $text = UploadedFile::fake()->createWithContent('notes.txt', 'This is a plain text upload.');
    $this->post(route('uploads.store'), ['file' => $text, 'clientId' => $this->clientId])
        ->assertSessionHasNoErrors();
    $this->assertDatabaseCount('files', 1);
});

test('service failures are reported and exposed as file errors to Inertia', function () {
    Exceptions::fake();
    $exception = new RuntimeException('Internal storage failure.');
    $this->partialMock(FileService::class, function ($mock) use ($exception) {
        $mock->shouldReceive('uploadFile')->once()->andThrow($exception);
    });

    $this->actingAs($this->user)->from(route('library.index'))
        ->withHeaders(['X-Inertia' => 'true'])
        ->post(route('uploads.store'), ['file' => $this->upload, 'clientId' => $this->clientId])
        ->assertRedirect(route('library.index'))
        ->assertSessionHasErrors(['file' => 'Unable to upload the file. Please try again.']);

    Exceptions::assertReported(fn (RuntimeException $reported) => $reported === $exception);
    $this->assertDatabaseCount('files', 0);
    $this->withCookie(session()->getName(), session()->getId())
        ->withoutHeader('X-Inertia')->get(route('library.index'))->assertInertia(fn (Assert $page) => $page
        ->component('library/Index')
        ->where('errors.file', 'Unable to upload the file. Please try again.'));
});

test('an upload identifier is required and must have the expected format', function (mixed $clientId) {
    $this->actingAs($this->user)->from(route('library.index'))
        ->post(route('uploads.store'), ['file' => $this->upload, 'clientId' => $clientId])
        ->assertRedirect(route('library.index'))->assertSessionHasErrors('clientId');

    $this->assertDatabaseCount('files', 0);
    expect($this->disk->allFiles())->toBe([]);
})->with([null, 'upload-1', str_repeat('g', 32), str_repeat('a', 33), [['invalid']]]);

test('repeating an upload request succeeds without duplicating the file', function () {
    $this->actingAs($this->user)->from(route('library.index'));
    $data = ['file' => $this->upload, 'clientId' => $this->clientId];

    $this->post(route('uploads.store'), $data)
        ->assertRedirect(route('library.index'))->assertSessionHasNoErrors();
    $first = File::sole();
    $this->post(route('uploads.store'), $data)
        ->assertRedirect(route('library.index'))->assertSessionHasNoErrors();

    expect(File::sole()->id)->toBe($first->id)
        ->and($this->disk->allFiles())->toBe([$first->path]);
});
