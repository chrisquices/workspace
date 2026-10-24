<?php

use App\Http\Resources\FileResource;
use App\Models\File;
use App\Services\FileService;
use Database\Factories\UserFactory;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Queue::fake();
    $this->disk = Storage::fake('local');
    $this->user = UserFactory::new()->create();
    $this->service = app(FileService::class);
});

test('library resolutions contain only tiers below the source', function (?int $width, ?int $height, array $values) {
    $file = new File(['uid' => 'image', 'extension' => 'png', 'mime_type' => 'image/png', 'size' => 0,
        'width' => $width, 'height' => $height, 'created_at' => now()]);
    $resource = (new FileResource($file))->resolve();

    expect(array_column($resource['resolutions'], 'value'))->toBe($values)
        ->and($resource['dimensions'])->toBe($width && $height ? $width.' × '.$height : null);

    foreach ($resource['resolutions'] as $resolution) {
        expect($resolution['width'])->toBeLessThanOrEqual($width)
            ->and($resolution['height'])->toBeLessThanOrEqual($height);
    }
})->with([
    [null, null, []], [600, 600, []], [1920, 1080, []], [1999, 1000, []],
    [2000, 1000, ['1k']], [1440, 2560, ['1k']], [2999, 1000, ['1k']],
    [3000, 1500, ['2k', '1k']], [3840, 2160, ['2k', '1k']],
    [4096, 2304, ['3k', '2k', '1k']], [2880, 5120, ['4k', '3k', '2k', '1k']],
]);

test('stored image dimensions respect rotation and mirroring metadata', function (int $orientation, int $width, int $height) {
    $source = UploadedFile::fake()->image('camera.jpg', 400, 200);
    $jpeg = file_get_contents($source->getPathname());
    $exif = "Exif\0\0II\x2a\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0".chr($orientation)."\0\0\0\0\0\0\0";
    $upload = UploadedFile::fake()->createWithContent('camera.jpg', substr($jpeg, 0, 2)."\xff\xe1".pack('n', strlen($exif) + 2).$exif.substr($jpeg, 2));
    $file = $this->service->uploadFile($upload, $this->user, bin2hex(random_bytes(16)));
    $original = $this->disk->get($file->path);
    $this->service->generateThumbnail($file->id);
    $file->refresh();

    expect([$file->width, $file->height])->toBe([$width, $height])
        ->and($this->disk->get($file->path))->toBe($original)
        ->and($file->thumbnail_pending)->toBeFalse();
})->with([
    [1, 400, 200], [2, 400, 200], [3, 400, 200], [4, 400, 200],
    [5, 200, 400], [6, 200, 400], [7, 200, 400], [8, 200, 400],
]);

test('the backfill records missing dimensions once and skips other media', function () {
    $file = $this->service->uploadFile(UploadedFile::fake()->image('cover.png', 600, 600), $this->user, bin2hex(random_bytes(16)));
    $video = $this->service->uploadFile(UploadedFile::fake()->create('clip.mp4', 1, 'video/mp4'), $this->user, bin2hex(random_bytes(16)));
    $paths = $this->disk->allFiles();
    $original = $this->disk->get($file->path);

    $this->artisan('app:backfill-file-dimensions')->expectsOutput('Updated 1 images; 0 failed.')->assertSuccessful();
    $file->refresh();

    expect([$file->width, $file->height])->toBe([600, 600])
        ->and($video->fresh()->width)->toBeNull()
        ->and($video->fresh()->height)->toBeNull()
        ->and($this->disk->allFiles())->toBe($paths)
        ->and($this->disk->get($file->path))->toBe($original);

    $this->artisan('app:backfill-file-dimensions')->expectsOutput('Updated 0 images; 0 failed.')->assertSuccessful();
});

test('the backfill reports unreadable images and continues to valid files', function () {
    Exceptions::fake();
    $missing = $this->service->uploadFile(UploadedFile::fake()->image('missing.png'), $this->user, bin2hex(random_bytes(16)));
    $this->disk->delete($missing->path);
    $broken = $this->service->uploadFile(UploadedFile::fake()->image('broken.png'), $this->user, bin2hex(random_bytes(16)));
    $this->disk->put($broken->path, 'invalid image');
    $valid = $this->service->uploadFile(UploadedFile::fake()->image('valid.png', 800, 400), $this->user, bin2hex(random_bytes(16)));

    $this->artisan('app:backfill-file-dimensions')->expectsOutput('Updated 1 images; 2 failed.')->assertFailed();

    expect([$valid->fresh()->width, $valid->fresh()->height])->toBe([800, 400])
        ->and($missing->fresh()->width)->toBeNull()
        ->and($broken->fresh()->width)->toBeNull();
    Exceptions::assertReportedCount(2);
});

test('AVIF uploads can be processed with dimensions and a thumbnail', function () {
    $source = new Imagick;
    $source->newImage(800, 400, 'red', 'avif');
    $source->setImageDepth(8);
    $upload = UploadedFile::fake()->createWithContent('cover.avif', $source->getImageBlob());
    $source->clear();

    $this->actingAs($this->user)->from(route('library.index'))->post(route('uploads.store'), [
        'file' => $upload, 'clientId' => bin2hex(random_bytes(16)),
    ])->assertRedirect(route('library.index'))->assertSessionHasNoErrors();

    $file = File::sole();
    $this->service->generateThumbnail($file->id);
    $file->refresh();

    expect($file->mime_type)->toBe('image/avif')
        ->and($file->extension)->toBe('avif')
        ->and([$file->width, $file->height])->toBe([800, 400])
        ->and($file->thumbnail_pending)->toBeFalse();
    $this->disk->assertExists($file->thumbnail_path);
});
