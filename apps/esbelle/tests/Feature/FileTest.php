<?php

use App\Services\FileService;
use Database\Factories\UserFactory;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

beforeEach(function () {
    Queue::fake();
    $this->disk = Storage::fake('local');
    $this->user = UserFactory::new()->create();
    $this->contents = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jC0YAAAAASUVORK5CYII=');
    $source = UploadedFile::fake()->createWithContent('photo.png', $this->contents);
    $upload = new UploadedFile($source->getPathname(), 'été photo.png', 'image/png', UPLOAD_ERR_OK, true);
    $this->file = app(FileService::class)->uploadFile($upload, $this->user, bin2hex(random_bytes(16)));
});

test('owners can view their private originals with the detected content type', function () {
    $response = $this->actingAs($this->user)->get(route('files.show', ['uid' => $this->file->uid]));

    $response->assertOk()
        ->assertHeader('Content-Type', 'image/png')
        ->assertHeader('X-Content-Type-Options', 'nosniff');

    expect($response->headers->get('Content-Disposition'))->toStartWith('inline;')
        ->and($response->headers->get('Cache-Control'))->toContain('private', 'no-store')
        ->and($response->baseResponse->getFile()->getContent())->toBe($this->contents);
});

test('guests cannot view private originals', function () {
    $this->get(route('files.show', ['uid' => $this->file->uid]))->assertRedirect(route('login'));
});

test('another users original returns not found', function () {
    $this->actingAs(UserFactory::new()->create())
        ->get(route('files.show', ['uid' => $this->file->uid]))->assertNotFound();
});

test('unknown and malformed file identifiers return not found', function (string $uid) {
    $this->actingAs($this->user)->get(route('files.show', ['uid' => $uid]))->assertNotFound();
})->with([fn () => Str::uuid()->toString(), 'not-a-file-uid']);

test('missing originals return not found', function () {
    $this->disk->delete($this->file->path);

    $this->actingAs($this->user)->get(route('files.show', ['uid' => $this->file->uid]))->assertNotFound();
});

test('thumbnail routes enforce ownership and serve private WebP previews', function (bool $animated) {
    $path = 'users/'.$this->user->id.'/thumbs/'.$this->file->uid.($animated ? '.animated' : '').'.webp';
    $this->disk->put($path, 'thumbnail content', 'private');
    $this->file->update([$animated ? 'thumbnail_animated_path' : 'thumbnail_path' => $path, 'thumbnail_pending' => false]);
    $url = route($animated ? 'files.thumbnail.animated' : 'files.thumbnail', ['uid' => $this->file->uid]);

    $this->get($url)->assertRedirect(route('login'));
    $this->actingAs(UserFactory::new()->create())->get($url)->assertNotFound();
    $response = $this->actingAs($this->user)->get($url);
    $response->assertOk()->assertHeader('Content-Type', 'image/webp');
    expect($response->headers->get('Cache-Control'))->toContain('private', 'no-store')
        ->and($response->baseResponse->getFile()->getContent())->toBe('thumbnail content');

    $this->disk->delete($path);
    $this->get($url)->assertNotFound();
})->with([false, true]);

test('owners can delete multiple originals and thumbnails without affecting unselected files', function () {
    $service = app(FileService::class);
    $second = $service->uploadFile(UploadedFile::fake()->create('second.txt'), $this->user, bin2hex(random_bytes(16)));
    $unselected = $service->uploadFile(UploadedFile::fake()->create('keep.txt'), $this->user, bin2hex(random_bytes(16)));
    $otherUserFile = $service->uploadFile(UploadedFile::fake()->create('private.txt'), UserFactory::new()->create(), bin2hex(random_bytes(16)));
    $paths = [];

    foreach ([$this->file, $second] as $file) {
        $thumbnailPath = 'users/'.$this->user->id.'/thumbs/'.$file->uid.'.webp';
        $animatedPath = 'users/'.$this->user->id.'/thumbs/'.$file->uid.'.animated.webp';
        $this->disk->put($thumbnailPath, 'thumbnail');
        $this->disk->put($animatedPath, 'animated thumbnail');
        $file->update(['thumbnail_path' => $thumbnailPath, 'thumbnail_animated_path' => $animatedPath, 'thumbnail_pending' => false]);
        $paths = [...$paths, $file->path, $thumbnailPath, $animatedPath];
    }

    $this->actingAs($this->user)->from(route('library.index'))
        ->delete(route('files.delete-multiple'), ['uids' => [$this->file->uid, $second->uid]])
        ->assertRedirect(route('library.index'))
        ->assertSessionHasNoErrors();

    $this->assertDatabaseMissing('files', ['id' => $this->file->id]);
    $this->assertDatabaseMissing('files', ['id' => $second->id]);
    $this->assertDatabaseHas('files', ['id' => $unselected->id]);
    $this->assertDatabaseHas('files', ['id' => $otherUserFile->id]);
    $this->disk->assertMissing($paths);
    $this->disk->assertExists([$unselected->path, $otherUserFile->path]);
});

test('a selection containing one asset can be deleted through the multiple endpoint', function () {
    $this->actingAs($this->user)->from(route('library.index'))
        ->delete(route('files.delete-multiple'), ['uids' => [$this->file->uid]])
        ->assertRedirect(route('library.index'))
        ->assertSessionHasNoErrors();

    $this->assertDatabaseMissing('files', ['id' => $this->file->id]);
    $this->disk->assertMissing($this->file->path);
});

test('guests cannot delete multiple files', function () {
    $this->delete(route('files.delete-multiple'), ['uids' => [$this->file->uid]])
        ->assertRedirect(route('login'));

    $this->assertDatabaseHas('files', ['id' => $this->file->id]);
    $this->disk->assertExists($this->file->path);
});

test('multiple deletion requires a nonempty list of UUIDs', function (array $payload, string $error) {
    $this->actingAs($this->user)->from(route('library.index'))
        ->delete(route('files.delete-multiple'), $payload)
        ->assertRedirect(route('library.index'))
        ->assertSessionHasErrors($error);

    $this->assertDatabaseHas('files', ['id' => $this->file->id]);
    $this->disk->assertExists($this->file->path);
})->with([
    'missing list' => [[], 'uids'],
    'empty list' => [['uids' => []], 'uids'],
    'scalar' => [['uids' => 'not-a-list'], 'uids'],
    'associative array' => [['uids' => ['asset' => '00000000-0000-4000-8000-000000000001']], 'uids'],
    'invalid UUID' => [['uids' => ['not-a-file-uid']], 'uids.0'],
    'nested array' => [['uids' => [['not-a-file-uid']]], 'uids.0'],
]);

test('duplicate selected identifiers are rejected before deletion', function () {
    $this->actingAs($this->user)->from(route('library.index'))
        ->delete(route('files.delete-multiple'), ['uids' => [$this->file->uid, $this->file->uid]])
        ->assertRedirect(route('library.index'))
        ->assertSessionHasErrors('uids.0');

    $this->assertDatabaseHas('files', ['id' => $this->file->id]);
    $this->disk->assertExists($this->file->path);
});

test('every selected identifier is checked before any file is deleted', function (bool $otherOwner) {
    $otherFile = app(FileService::class)->uploadFile(UploadedFile::fake()->create('private.txt'), UserFactory::new()->create(), bin2hex(random_bytes(16)));
    $uid = $otherOwner ? $otherFile->uid : Str::uuid()->toString();

    $this->actingAs($this->user)->from(route('library.index'))
        ->delete(route('files.delete-multiple'), ['uids' => [$this->file->uid, $uid]])
        ->assertRedirect(route('library.index'))
        ->assertSessionHasErrors(['uids' => 'One or more selected assets are no longer available.']);

    $this->assertDatabaseHas('files', ['id' => $this->file->id]);
    $this->assertDatabaseHas('files', ['id' => $otherFile->id]);
    $this->disk->assertExists([$this->file->path, $otherFile->path]);
})->with([false, true]);

test('a partial multiple deletion can retry only its remaining files', function (bool $throws) {
    Exceptions::fake();
    $service = app(FileService::class);
    $second = $service->uploadFile(UploadedFile::fake()->create('second.txt'), $this->user, bin2hex(random_bytes(16)));
    $third = $service->uploadFile(UploadedFile::fake()->create('third.txt'), $this->user, bin2hex(random_bytes(16)));
    $filesystem = app('filesystem');
    $failingDisk = Mockery::mock(FilesystemAdapter::class);
    Storage::shouldReceive('disk')->twice()->with('local')->andReturn($this->disk, $failingDisk);

    if ($throws) {
        $failingDisk->shouldReceive('delete')->once()->with($second->path)->andThrow(new RuntimeException('Storage unavailable.'));
    } else {
        $failingDisk->shouldReceive('delete')->once()->with($second->path)->andReturnFalse();
    }

    $this->actingAs($this->user)->from(route('library.index'))
        ->delete(route('files.delete-multiple'), ['uids' => [$this->file->uid, $second->uid, $third->uid]])
        ->assertRedirect(route('library.index'))
        ->assertSessionHasErrors(['uids' => 'Unable to delete all selected assets. Please try again.']);

    Exceptions::assertReported(RuntimeException::class);
    $this->assertDatabaseMissing('files', ['id' => $this->file->id]);
    $this->assertDatabaseHas('files', ['id' => $second->id]);
    $this->assertDatabaseHas('files', ['id' => $third->id]);
    $this->disk->assertMissing($this->file->path);
    $this->disk->assertExists([$second->path, $third->path]);

    Storage::swap($filesystem);
    $this->delete(route('files.delete-multiple'), ['uids' => [$second->uid, $third->uid]])
        ->assertRedirect(route('library.index'))
        ->assertSessionHasNoErrors();

    $this->assertDatabaseMissing('files', ['id' => $second->id]);
    $this->assertDatabaseMissing('files', ['id' => $third->id]);
    $this->disk->assertMissing([$second->path, $third->path]);
})->with([false, true]);

test('files without thumbnails return not found from the thumbnail route', function (bool $animated) {
    $this->actingAs($this->user)
        ->get(route($animated ? 'files.thumbnail.animated' : 'files.thumbnail', ['uid' => $this->file->uid]))->assertNotFound();
})->with([false, true]);

test('owners can delete an original and both thumbnails without affecting other files', function () {
    $thumbnailPath = 'users/'.$this->user->id.'/thumbs/'.$this->file->uid.'.webp';
    $animatedPath = 'users/'.$this->user->id.'/thumbs/'.$this->file->uid.'.animated.webp';
    $this->disk->put($thumbnailPath, 'thumbnail');
    $this->disk->put($animatedPath, 'animated thumbnail');
    $this->file->update(['thumbnail_path' => $thumbnailPath, 'thumbnail_animated_path' => $animatedPath, 'thumbnail_pending' => false]);
    $otherFile = app(FileService::class)->uploadFile(UploadedFile::fake()->create('keep.txt'), $this->user, bin2hex(random_bytes(16)));

    $this->actingAs($this->user)->from(route('library.index'))
        ->delete(route('files.delete', ['uid' => $this->file->uid]))
        ->assertRedirect(route('library.index'))
        ->assertSessionHasNoErrors();

    $this->assertDatabaseMissing('files', ['id' => $this->file->id]);
    $this->assertDatabaseHas('files', ['id' => $otherFile->id]);
    $this->disk->assertMissing([$this->file->path, $thumbnailPath, $animatedPath]);
    $this->disk->assertExists($otherFile->path);
});

test('guests cannot delete files', function () {
    $this->delete(route('files.delete', ['uid' => $this->file->uid]))->assertRedirect(route('login'));

    $this->assertDatabaseHas('files', ['id' => $this->file->id]);
    $this->disk->assertExists($this->file->path);
});

test('another users file cannot be deleted', function () {
    $this->actingAs(UserFactory::new()->create())
        ->delete(route('files.delete', ['uid' => $this->file->uid]))->assertNotFound();

    $this->assertDatabaseHas('files', ['id' => $this->file->id]);
    $this->disk->assertExists($this->file->path);
});

test('unknown and malformed file identifiers cannot be deleted', function (string $uid) {
    $this->actingAs($this->user)->delete(route('files.delete', ['uid' => $uid]))->assertNotFound();

    $this->assertDatabaseHas('files', ['id' => $this->file->id]);
    $this->disk->assertExists($this->file->path);
})->with([fn () => Str::uuid()->toString(), 'not-a-file-uid']);

test('files can be deleted when their stored original and thumbnails are already missing', function () {
    $this->disk->delete($this->file->path);
    $this->file->update([
        'thumbnail_path' => 'users/'.$this->user->id.'/thumbs/'.$this->file->uid.'.webp',
        'thumbnail_animated_path' => 'users/'.$this->user->id.'/thumbs/'.$this->file->uid.'.animated.webp',
    ]);

    $this->actingAs($this->user)->from(route('library.index'))
        ->delete(route('files.delete', ['uid' => $this->file->uid]))
        ->assertRedirect(route('library.index'))
        ->assertSessionHasNoErrors();

    $this->assertDatabaseMissing('files', ['id' => $this->file->id]);
});

test('partial deletion failures preserve the original and can be retried', function (bool $throws) {
    Exceptions::fake();
    $filesystem = app('filesystem');
    $thumbnailPath = 'users/'.$this->user->id.'/thumbs/'.$this->file->uid.'.webp';
    $animatedPath = 'users/'.$this->user->id.'/thumbs/'.$this->file->uid.'.animated.webp';
    $this->disk->put($thumbnailPath, 'thumbnail');
    $this->disk->put($animatedPath, 'animated thumbnail');
    $this->file->update(['thumbnail_path' => $thumbnailPath, 'thumbnail_animated_path' => $animatedPath, 'thumbnail_pending' => false]);
    $disk = Mockery::mock(FilesystemAdapter::class);
    Storage::shouldReceive('disk')->once()->with('local')->andReturn($disk);
    $disk->shouldReceive('delete')->once()->with($thumbnailPath)->andReturnUsing(fn (string $path) => $this->disk->delete($path));

    if ($throws) {
        $disk->shouldReceive('delete')->once()->with($animatedPath)->andThrow(new RuntimeException('Storage unavailable.'));
    } else {
        $disk->shouldReceive('delete')->once()->with($animatedPath)->andReturnFalse();
    }

    $this->actingAs($this->user)->from(route('library.index'))
        ->delete(route('files.delete', ['uid' => $this->file->uid]))
        ->assertRedirect(route('library.index'))
        ->assertSessionHasErrors(['file' => 'Unable to delete the file. Please try again.']);

    Exceptions::assertReported(RuntimeException::class);
    $this->assertDatabaseHas('files', ['id' => $this->file->id]);
    $this->disk->assertExists([$this->file->path, $animatedPath]);
    $this->disk->assertMissing($thumbnailPath);

    Storage::swap($filesystem);
    $this->delete(route('files.delete', ['uid' => $this->file->uid]))->assertSessionHasNoErrors();

    $this->assertDatabaseMissing('files', ['id' => $this->file->id]);
    $this->disk->assertMissing([$this->file->path, $thumbnailPath, $animatedPath]);
})->with([false, true]);
