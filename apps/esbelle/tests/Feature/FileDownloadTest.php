<?php

use App\Helpers\FileHelper;
use App\Http\Resources\FileResource;
use App\Models\File;
use App\Services\FileService;
use Database\Factories\UserFactory;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

beforeEach(function () {
    Queue::fake();
    $this->disk = Storage::fake('local');
    $this->user = UserFactory::new()->create();
    $this->file = app(FileService::class)->uploadFile(UploadedFile::fake()->image('été photo.png', 3200, 1600), $this->user, bin2hex(random_bytes(16)));
    app(FileService::class)->storeImageDimensions($this->file);
});

test('owners can download the exact source with its source filename', function () {
    $contents = $this->disk->get($this->file->path);
    $response = $this->actingAs($this->user)->getJson(route('files.download', [
        'uid' => $this->file->uid, 'format' => 'source',
    ]));

    $response->assertOk()->assertDownload('ete photo.png')
        ->assertHeader('Content-Type', 'image/png')
        ->assertHeader('X-Content-Type-Options', 'nosniff');

    expect($response->baseResponse->getFile()->getContent())->toBe($contents)
        ->and($response->headers->get('Content-Disposition'))->toContain("filename*=utf-8''".rawurlencode('été photo.png'))
        ->and($response->headers->get('Cache-Control'))->toContain('private', 'no-store');
});

test('image variations have the requested format and dimensions without changing storage or records', function (string $format, string $mimeType, int $width, int $height, string $filename) {
    $paths = $this->disk->allFiles();
    $original = $this->disk->get($this->file->path);
    $attributes = $this->file->fresh()->getAttributes();
    $diskLimit = Imagick::getResourceLimit(Imagick::RESOURCETYPE_DISK);
    $response = $this->actingAs($this->user)->getJson(route('files.download', [
        'uid' => $this->file->uid, 'format' => $format,
    ]));

    $response->assertOk()->assertDownload(Str::ascii($filename))
        ->assertHeader('Content-Type', $mimeType)
        ->assertHeader('X-Content-Type-Options', 'nosniff');

    $contents = $response->streamedContent();
    $image = new Imagick;

    try {
        $image->readImageBlob($contents);
        expect($image->getImageWidth())->toBe($width)
            ->and($image->getImageHeight())->toBe($height)
            ->and(getimagesizefromstring($contents)['mime'])->toBe($mimeType)
            ->and($image->getNumberImages())->toBe(1);
    } finally {
        $image->clear();
    }

    expect($response->headers->get('Content-Length'))->toBe((string) strlen($contents))
        ->and($response->headers->get('Content-Disposition'))->toContain("filename*=utf-8''".rawurlencode($filename))
        ->and($response->headers->get('Cache-Control'))->toContain('private', 'no-store')
        ->and($this->disk->allFiles())->toBe($paths)
        ->and($this->disk->get($this->file->path))->toBe($original)
        ->and($this->file->fresh()->getAttributes())->toBe($attributes)
        ->and(File::count())->toBe(1)
        ->and(Imagick::getResourceLimit(Imagick::RESOURCETYPE_DISK))->toBe($diskLimit);
})->with([
    ['2k-png', 'image/png', 2048, 1024, 'été photo-2k.png'],
    ['2k-jpg', 'image/jpeg', 2048, 1024, 'été photo-2k.jpg'],
    ['1k-png', 'image/png', 1024, 512, 'été photo-1k.png'],
    ['1k-jpg', 'image/jpeg', 1024, 512, 'été photo-1k.jpg'],
]);

test('variations preserve portrait proportions and reject unavailable sizes', function (int $width, int $height, int $expectedWidth, int $expectedHeight) {
    $source = UploadedFile::fake()->image('portrait.png', $width, $height);
    $this->disk->put($this->file->path, file_get_contents($source->getPathname()));
    $this->file->update(['width' => $width, 'height' => $height]);
    $response = $this->actingAs($this->user)->getJson(route('files.download', [
        'uid' => $this->file->uid, 'format' => '1k-png',
    ]));

    if (max($width, $height) < 2000) {
        $response->assertUnprocessable();

        return;
    }

    $response->assertOk();
    $image = new Imagick;

    try {
        $image->readImageBlob($response->streamedContent());
        expect($image->getImageWidth())->toBe($expectedWidth)
            ->and($image->getImageHeight())->toBe($expectedHeight);
    } finally {
        $image->clear();
    }
})->with([[1600, 3200, 512, 1024], [80, 40, 80, 40]]);

test('PNG preserves transparency and JPG flattens it onto white', function (string $format) {
    $source = new Imagick;
    $source->newImage(3200, 1600, 'transparent', 'png');
    $this->disk->put($this->file->path, $source->getImageBlob());
    $source->clear();

    $response = $this->actingAs($this->user)->getJson(route('files.download', [
        'uid' => $this->file->uid, 'format' => $format,
    ]))->assertOk();
    $image = new Imagick;

    try {
        $image->readImageBlob($response->streamedContent());
        $pixel = $image->getImagePixelColor(0, 0)->getColor(true);

        if ($format === '1k-png') {
            expect($pixel['a'])->toBe(0.0);
        } else {
            expect($pixel['r'])->toBe(1.0)
                ->and($pixel['g'])->toBe(1.0)
                ->and($pixel['b'])->toBe(1.0)
                ->and($pixel['a'])->toBe(1.0);
        }
    } finally {
        $image->clear();
    }
})->with(['1k-png', '1k-jpg']);

test('rotated photos are oriented before they are resized and metadata is removed', function () {
    $source = UploadedFile::fake()->image('rotated.jpg', 3200, 1600);
    $jpeg = file_get_contents($source->getPathname());
    $exif = "Exif\0\0II\x2a\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0\x06\0\0\0\0\0\0\0";
    $this->disk->put($this->file->path, substr($jpeg, 0, 2)."\xff\xe1".pack('n', strlen($exif) + 2).$exif.substr($jpeg, 2));
    $this->file->update(FileHelper::readImageDimensions($this->disk->path($this->file->path)));

    expect([$this->file->width, $this->file->height])->toBe([1600, 3200]);

    $response = $this->actingAs($this->user)->getJson(route('files.download', [
        'uid' => $this->file->uid, 'format' => '1k-jpg',
    ]))->assertOk();
    $image = new Imagick;

    try {
        $image->readImageBlob($response->streamedContent());
        expect($image->getImageWidth())->toBe(512)
            ->and($image->getImageHeight())->toBe(1024)
            ->and($image->getImageProfiles())->toBe([]);
    } finally {
        $image->clear();
    }
});

test('animated images export a single image frame', function () {
    $animation = new Imagick;

    foreach (['red', 'blue'] as $color) {
        $frame = new Imagick;
        $frame->newImage(3200, 1600, $color, 'gif');
        $animation->addImage($frame);
        $frame->clear();
    }

    $this->disk->put($this->file->path, $animation->getImagesBlob());
    $animation->clear();
    $response = $this->actingAs($this->user)->getJson(route('files.download', [
        'uid' => $this->file->uid, 'format' => '1k-png',
    ]))->assertOk();
    $image = new Imagick;

    try {
        $image->readImageBlob($response->streamedContent());
        expect($image->getNumberImages())->toBe(1)
            ->and($image->getImagePixelColor(0, 0)->getColor(true)['r'])->toBe(1.0);
    } finally {
        $image->clear();
    }
});

test('guests and other users cannot download originals or variations', function (string $format) {
    $url = route('files.download', ['uid' => $this->file->uid, 'format' => $format]);
    $this->getJson($url)->assertUnauthorized();
    $this->actingAs(UserFactory::new()->create())->getJson($url)->assertNotFound();
})->with(['source', '1k-png']);

test('download requests reject missing or unsupported formats', function (mixed $format) {
    $this->actingAs($this->user)->getJson(route('files.download', [
        'uid' => $this->file->uid, 'format' => $format,
    ]))->assertUnprocessable()->assertJsonValidationErrors('format');
})->with([null, '5k-png', '1k-webp', '../source', fn () => ['1k-png']]);

test('downloads reject resolutions in the source tier or above', function (string $format) {
    $this->actingAs($this->user)->getJson(route('files.download', [
        'uid' => $this->file->uid, 'format' => $format,
    ]))->assertUnprocessable()->assertJsonPath('message', 'This image resolution is not available for this file.');
})->with(['3k-source', '4k-png']);

test('source-format variations preserve their encoding and offer JPG conversion', function (string $extension, string $mimeType) {
    $source = new Imagick;
    $source->newImage(3200, 1600, 'red', $extension);
    $source->setImageDepth(8);
    $this->disk->put($this->file->path, $source->getImageBlob());
    $source->clear();
    $this->file->update(['name' => 'photo.'.$extension, 'extension' => $extension, 'mime_type' => $mimeType]);
    $paths = $this->disk->allFiles();
    $original = $this->disk->get($this->file->path);

    foreach (['source' => $mimeType, 'jpg' => 'image/jpeg', 'png' => 'image/png'] as $encoding => $expectedMimeType) {
        $outputExtension = $encoding === 'source' ? $extension : $encoding;
        $response = $this->actingAs($this->user)->getJson(route('files.download', [
            'uid' => $this->file->uid, 'format' => '1k-'.$encoding,
        ]))->assertOk()->assertDownload('photo-1k.'.$outputExtension)->assertHeader('Content-Type', $expectedMimeType);
        $metadata = getimagesizefromstring($response->streamedContent());

        expect([$metadata[0], $metadata[1], $metadata['mime']])->toBe([1024, 512, $expectedMimeType]);
    }

    expect($this->disk->allFiles())->toBe($paths)
        ->and($this->disk->get($this->file->path))->toBe($original);
})->with([
    ['png', 'image/png'], ['jpg', 'image/jpeg'], ['jpeg', 'image/jpeg'],
    ['webp', 'image/webp'], ['avif', 'image/avif'], ['gif', 'image/gif'],
]);

test('3K and 4K downloads match the dimensions advertised for a portrait 5K source', function () {
    $source = UploadedFile::fake()->image('portrait.png', 2880, 5120);
    $this->disk->put($this->file->path, file_get_contents($source->getPathname()));
    $this->file->update(['width' => 2880, 'height' => 5120]);
    $resource = (new FileResource($this->file))->resolve();

    expect($resource['resolutions'])->toBe([
        ['value' => '4k', 'width' => 2304, 'height' => 4096],
        ['value' => '3k', 'width' => 1728, 'height' => 3072],
        ['value' => '2k', 'width' => 1152, 'height' => 2048],
        ['value' => '1k', 'width' => 576, 'height' => 1024],
    ]);

    foreach (array_slice($resource['resolutions'], 0, 2) as $resolution) {
        $response = $this->actingAs($this->user)->getJson(route('files.download', [
            'uid' => $this->file->uid, 'format' => $resolution['value'].'-png',
        ]))->assertOk();
        $metadata = getimagesizefromstring($response->streamedContent());

        expect([$metadata[0], $metadata[1]])->toBe([$resolution['width'], $resolution['height']]);
    }
});

test('rounded output dimensions agree with the menu for nonstandard aspect ratios', function () {
    $source = UploadedFile::fake()->image('wide.png', 3333, 1499);
    $this->disk->put($this->file->path, file_get_contents($source->getPathname()));
    $this->file->update(['width' => 3333, 'height' => 1499]);
    $resolution = (new FileResource($this->file))->resolve()['resolutions'][0];
    $response = $this->actingAs($this->user)->getJson(route('files.download', [
        'uid' => $this->file->uid, 'format' => $resolution['value'].'-source',
    ]))->assertOk();
    $metadata = getimagesizefromstring($response->streamedContent());

    expect([$metadata[0], $metadata[1]])->toBe([$resolution['width'], $resolution['height']]);
});

test('unknown and malformed identifiers cannot be exported', function (string $uid) {
    $this->actingAs($this->user)->getJson(route('files.download', [
        'uid' => $uid, 'format' => '1k-png',
    ]))->assertNotFound();
})->with([fn () => Str::uuid()->toString(), 'not-a-file-uid']);

test('missing originals return not found when downloading', function (string $format) {
    $this->disk->delete($this->file->path);
    $this->actingAs($this->user)->getJson(route('files.download', [
        'uid' => $this->file->uid, 'format' => $format,
    ]))->assertNotFound();
})->with(['source', '2k-jpg']);

test('non-images can be downloaded unchanged but cannot be exported as image variations', function (string $mimeType, string $extension) {
    $this->file->update(['name' => 'media.'.$extension, 'extension' => $extension, 'mime_type' => $mimeType]);
    $this->disk->put($this->file->path, 'original media bytes');

    $response = $this->actingAs($this->user)->getJson(route('files.download', [
        'uid' => $this->file->uid, 'format' => 'source',
    ]))->assertOk()->assertDownload('media.'.$extension)->assertHeader('Content-Type', $mimeType);

    expect($response->baseResponse->getFile()->getContent())->toBe('original media bytes');

    $this->getJson(route('files.download', ['uid' => $this->file->uid, 'format' => '2k-png']))
        ->assertUnprocessable()->assertJsonPath('message', 'Image variations are only available for photos.');
})->with([['video/mp4', 'mp4'], ['audio/mpeg', 'mp3']]);

test('failed conversions leave no derivative files and restore the image resource limit', function () {
    Exceptions::fake();
    $this->disk->put($this->file->path, 'invalid image');
    $paths = $this->disk->allFiles();
    $diskLimit = Imagick::getResourceLimit(Imagick::RESOURCETYPE_DISK);

    $this->actingAs($this->user)->getJson(route('files.download', [
        'uid' => $this->file->uid, 'format' => '1k-png',
    ]))->assertUnprocessable()->assertJsonPath('message', 'Unable to prepare this image. Try downloading the original.');

    expect($this->disk->allFiles())->toBe($paths)
        ->and($this->file->fresh())->not->toBeNull()
        ->and(Imagick::getResourceLimit(Imagick::RESOURCETYPE_DISK))->toBe($diskLimit);
    Exceptions::assertReported(ImagickException::class);
});

test('image variations fail instead of falling back to a disk pixel cache', function () {
    Exceptions::fake();
    $paths = $this->disk->allFiles();
    $memoryLimit = (int) Imagick::getResourceLimit(Imagick::RESOURCETYPE_MEMORY);
    Imagick::setResourceLimit(Imagick::RESOURCETYPE_MEMORY, 1);

    try {
        $this->actingAs($this->user)->getJson(route('files.download', [
            'uid' => $this->file->uid, 'format' => '1k-png',
        ]))->assertUnprocessable()->assertJsonPath('message', 'Unable to prepare this image. Try downloading the original.');
    } finally {
        Imagick::setResourceLimit(Imagick::RESOURCETYPE_MEMORY, $memoryLimit);
    }

    expect($this->disk->allFiles())->toBe($paths);
    Exceptions::assertReported(ImagickException::class);
});
