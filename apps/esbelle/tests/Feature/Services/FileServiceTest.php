<?php

use App\Models\File;
use App\Services\FileService;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Database\QueryException;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Sleep;
use Illuminate\Support\Str;

beforeEach(function () {
    Queue::fake();
    $this->disk = Storage::fake('local');
    $this->user = UserFactory::new()->create();
    $this->clientId = bin2hex(random_bytes(16));
    $this->source = UploadedFile::fake()->createWithContent('source.png', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jC0YAAAAASUVORK5CYII='));
    $this->upload = new UploadedFile($this->source->getPathname(), '../../photo.jpg', 'video/mp4', UPLOAD_ERR_OK, true);
});

test('uploads store private originals with ownership and server detected metadata', function () {
    $file = app(FileService::class)->uploadFile($this->upload, $this->user, $this->clientId);

    expect($file->exists)->toBeTrue()
        ->and(Str::isUuid($file->uid))->toBeTrue()
        ->and($file->user_id)->toBe($this->user->id)
        ->and($file->client_id)->toBe($this->clientId)
        ->and($file->name)->toBe('image.jpg')
        ->and($file->extension)->toBe('png')
        ->and($file->mime_type)->toBe('image/png')
        ->and($file->size)->toBe(filesize($this->source->getPathname()))
        ->and($file->disk)->toBe('local')
        ->and($file->path)->toBe('users/'.$this->user->id.'/files/'.$file->uid.'.png')
        ->and($this->disk->get($file->path))->toBe(file_get_contents($this->source->getPathname()))
        ->and($this->disk->getVisibility($file->path))->toBe('private');

    $this->assertDatabaseHas('files', ['id' => $file->id, 'uid' => $file->uid, 'user_id' => $this->user->id]);
});

test('uploads with identical names retain separate originals', function () {
    $service = app(FileService::class);
    $first = $service->uploadFile($this->upload, $this->user, $this->clientId);
    $second = $service->uploadFile($this->upload, $this->user, bin2hex(random_bytes(16)));

    expect($first->uid)->not->toBe($second->uid)
        ->and($first->path)->not->toBe($second->path);

    $this->disk->assertExists([$first->path, $second->path]);
    $this->assertDatabaseCount('files', 2);
});

test('database failures remove the stored original', function () {
    $this->user->delete();

    expect(fn () => app(FileService::class)->uploadFile($this->upload, $this->user, $this->clientId))
        ->toThrow(QueryException::class);

    expect($this->disk->allFiles())->toBe([]);
    $this->assertDatabaseCount('files', 0);
});

test('failures after insertion roll back the record and remove the original', function () {
    File::created(function () {
        throw new RuntimeException('Record callback failed.');
    });

    try {
        expect(fn () => app(FileService::class)->uploadFile($this->upload, $this->user, $this->clientId))
            ->toThrow(RuntimeException::class, 'Record callback failed.');
    } finally {
        File::flushEventListeners();
    }

    expect($this->disk->allFiles())->toBe([]);
    $this->assertDatabaseCount('files', 0);
});

test('storage failures clean up partial writes without creating a record', function (bool $throws) {
    $disk = Mockery::mock(FilesystemAdapter::class);
    Storage::shouldReceive('disk')->once()->with('local')->andReturn($disk);
    $disk->shouldReceive('putFileAs')->once()->andReturnUsing(function (...$arguments) use ($throws) {
        $this->disk->putFileAs(...$arguments);

        if ($throws) {
            throw new RuntimeException('Storage write failed.');
        }

        return false;
    });
    $disk->shouldReceive('delete')->once()->andReturnUsing(fn (string $path) => $this->disk->delete($path));

    expect(fn () => app(FileService::class)->uploadFile($this->upload, $this->user, $this->clientId))
        ->toThrow(RuntimeException::class, $throws ? 'Storage write failed.' : 'Unable to store the uploaded file.');

    expect($this->disk->allFiles())->toBe([]);
    $this->assertDatabaseCount('files', 0);
})->with([false, true]);

test('cleanup failures are reported while preserving the original database error', function (bool $throws) {
    Exceptions::fake();
    $this->user->delete();
    $disk = Mockery::mock(FilesystemAdapter::class);
    Storage::shouldReceive('disk')->once()->with('local')->andReturn($disk);
    $disk->shouldReceive('putFileAs')->once()->andReturnUsing(fn (...$arguments) => $this->disk->putFileAs(...$arguments));

    if ($throws) {
        $disk->shouldReceive('delete')->once()->andThrow(new RuntimeException('Cleanup failed.'));
    } else {
        $disk->shouldReceive('delete')->once()->andReturnFalse();
    }

    expect(fn () => app(FileService::class)->uploadFile($this->upload, $this->user, $this->clientId))
        ->toThrow(QueryException::class);

    Exceptions::assertReported(RuntimeException::class);
    Exceptions::assertReportedCount(1);
    $this->assertDatabaseCount('files', 0);
})->with([false, true]);

test('incomplete uploads are rejected before writing storage or records', function () {
    $upload = new UploadedFile($this->source->getPathname(), 'photo.png', 'image/png', UPLOAD_ERR_PARTIAL, true);

    expect(fn () => app(FileService::class)->uploadFile($upload, $this->user, $this->clientId))
        ->toThrow(RuntimeException::class, 'The uploaded file is not valid.');

    expect($this->disk->allFiles())->toBe([]);
    $this->assertDatabaseCount('files', 0);
});

test('retrying a completed upload returns the same record and original', function () {
    $service = app(FileService::class);
    $first = $service->uploadFile($this->upload, $this->user, $this->clientId);
    $retry = $service->uploadFile($this->upload, $this->user, $this->clientId);

    expect($retry->id)->toBe($first->id)
        ->and($retry->uid)->toBe($first->uid)
        ->and($this->disk->allFiles())->toBe([$first->path]);
    $this->assertDatabaseCount('files', 1);
});

test('upload identifiers are scoped to their owner', function () {
    $otherUser = UserFactory::new()->create();
    $service = app(FileService::class);
    $first = $service->uploadFile($this->upload, $this->user, $this->clientId);
    $second = $service->uploadFile($this->upload, $otherUser, $this->clientId);

    expect($second->id)->not->toBe($first->id)
        ->and($second->user_id)->toBe($otherUser->id)
        ->and($second->path)->not->toBe($first->path);
    $this->assertDatabaseCount('files', 2);
    $this->disk->assertExists([$first->path, $second->path]);
});

test('a failed upload can reuse its identifier on retry', function () {
    File::creating(function () {
        throw new RuntimeException('Temporary database failure.');
    });

    try {
        expect(fn () => app(FileService::class)->uploadFile($this->upload, $this->user, $this->clientId))
            ->toThrow(RuntimeException::class, 'Temporary database failure.');
    } finally {
        File::flushEventListeners();
    }

    $retry = app(FileService::class)->uploadFile($this->upload, $this->user, $this->clientId);

    expect($retry->client_id)->toBe($this->clientId)
        ->and($this->disk->allFiles())->toBe([$retry->path]);
    $this->assertDatabaseCount('files', 1);
});

test('overlapping retries retain only the winning record and original', function () {
    $service = app(FileService::class);
    $winner = null;
    $interleaved = false;
    $disk = Mockery::mock(FilesystemAdapter::class);
    Storage::shouldReceive('disk')->twice()->with('local')->andReturn($disk);
    $disk->shouldReceive('putFileAs')->twice()->andReturnUsing(function (...$arguments) use ($service, &$winner, &$interleaved) {
        $path = $this->disk->putFileAs(...$arguments);

        if (! $interleaved) {
            $interleaved = true;
            $winner = $service->uploadFile($this->upload, $this->user, $this->clientId);
        }

        return $path;
    });
    $disk->shouldReceive('delete')->once()->andReturnUsing(fn (string $path) => $this->disk->delete($path));

    $retry = $service->uploadFile($this->upload, $this->user, $this->clientId);

    expect($retry->id)->toBe($winner->id)
        ->and($this->disk->allFiles())->toBe([$winner->path]);
    $this->assertDatabaseCount('files', 1);
});

test('deleting a stale file model removes thumbnails completed since it was loaded', function () {
    $service = app(FileService::class);
    $file = $service->uploadFile(UploadedFile::fake()->image('photo.png', 80, 40), $this->user, $this->clientId);
    $service->generateThumbnail($file->id);

    expect($file->thumbnail_path)->toBeNull()
        ->and($file->fresh()->thumbnail_path)->not->toBeNull();

    $service->deleteFile($file);
    $service->generateThumbnail($file->id);

    $this->assertDatabaseMissing('files', ['id' => $file->id]);
    expect($this->disk->allFiles())->toBe([]);
});

test('deletion and thumbnail generation respect an active file lock', function (bool $deleting) {
    Sleep::fake(syncWithCarbon: true);
    $service = app(FileService::class);
    $file = $service->uploadFile(UploadedFile::fake()->image('photo.png', 80, 40), $this->user, $this->clientId);
    $lock = Cache::lock('files:'.$file->id, 120);
    expect($lock->get())->toBeTrue();

    try {
        expect(fn () => $deleting ? $service->deleteFile($file) : $service->generateThumbnail($file->id))
            ->toThrow(LockTimeoutException::class);

        $this->assertDatabaseHas('files', ['id' => $file->id, 'thumbnail_pending' => true]);
        expect($this->disk->allFiles())->toBe([$file->path]);
    } finally {
        $lock->release();
    }

    $service->generateThumbnail($file->id);
    $service->deleteFile($file);

    $this->assertDatabaseMissing('files', ['id' => $file->id]);
    expect($this->disk->allFiles())->toBe([]);
})->with([false, true]);
