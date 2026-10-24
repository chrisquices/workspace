<?php

use App\Helpers\FileHelper;
use App\Jobs\GenerateFileThumbnail;
use App\Services\FileService;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Bus\Dispatcher;
use Illuminate\Http\UploadedFile;
use Illuminate\Process\Exceptions\ProcessFailedException;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->queueManager = app('queue');
    Queue::fake();
    $this->disk = Storage::fake('local');
    $this->user = UserFactory::new()->create();
    $this->upload = UploadedFile::fake()->image('photo.jpg', 800, 400);
    $this->service = app(FileService::class);
    $this->clientId = bin2hex(random_bytes(16));
});

test('file creation dispatches exactly one thumbnail job after commit', function () {
    DB::beginTransaction();
    $file = $this->service->uploadFile($this->upload, $this->user, $this->clientId);
    Queue::assertNothingPushed();
    DB::commit();

    Queue::assertPushed(GenerateFileThumbnail::class, fn ($job) => $job->fileId === $file->id);
    $this->service->uploadFile($this->upload, $this->user, $this->clientId);
    Queue::assertPushed(GenerateFileThumbnail::class, 1);
    expect($file->fresh()->thumbnail_pending)->toBeTrue();
});

test('rolled back file creation never dispatches a thumbnail job', function () {
    DB::beginTransaction();
    $this->service->uploadFile($this->upload, $this->user, $this->clientId);
    DB::rollBack();

    Queue::assertNothingPushed();
    $this->assertDatabaseCount('files', 0);
});

test('queue dispatch failures preserve the committed file and original', function () {
    Exceptions::fake();
    $exception = new RuntimeException('Queue unavailable.');
    $this->mock(Dispatcher::class, fn ($mock) => $mock->shouldReceive('dispatch')->once()->andThrow($exception));

    $file = $this->service->uploadFile($this->upload, $this->user, $this->clientId);

    Exceptions::assertReported(fn (RuntimeException $reported) => $reported === $exception);
    $this->assertDatabaseCount('files', 1);
    $this->disk->assertExists($file->path);
    expect($file->fresh()->thumbnail_pending)->toBeFalse();
});

test('image jobs save small private thumbnails and preserve the original', function () {
    $file = $this->service->uploadFile($this->upload, $this->user, $this->clientId);
    $original = $this->disk->get($file->path);
    (new GenerateFileThumbnail($file->id, $this->service))->handle();
    $file->refresh();
    $thumbnail = $this->disk->get($file->thumbnail_path);
    $metadata = getimagesizefromstring($thumbnail);

    expect($file->thumbnail_pending)->toBeFalse()
        ->and($file->width)->toBe(800)
        ->and($file->height)->toBe(400)
        ->and($file->duration)->toBeNull()
        ->and($file->thumbnail_animated_path)->toBeNull()
        ->and($file->thumbnail_path)->toBe('users/'.$this->user->id.'/thumbs/'.$file->uid.'.webp')
        ->and($metadata[0])->toBe(384)
        ->and($metadata[1])->toBe(192)
        ->and($metadata['mime'])->toBe('image/webp')
        ->and($this->disk->getVisibility($file->thumbnail_path))->toBe('private')
        ->and($this->disk->get($file->path))->toBe($original);

    (new GenerateFileThumbnail($file->id, $this->service))->handle();
    expect($this->disk->get($file->thumbnail_path))->toBe($thumbnail);
    $this->actingAs($this->user)->get(route('library.index'))->assertInertia(fn (Assert $page) => $page
        ->where('libraryItems.0.thumbnailUrl', route('files.thumbnail', ['uid' => $file->uid]))
        ->where('libraryItems.0.thumbnailAnimatedUrl', null)
        ->where('libraryItems.0.duration', null)
        ->where('libraryItems.0.durationFormatted', null)
        ->where('libraryItems.0.thumbnailPending', false));
});

test('video jobs generate static and bounded animated previews', function (float $duration, int $rate, int $expectedFrames) {
    $this->disk->makeDirectory('fixtures');
    $path = $this->disk->path('fixtures/short.mp4');
    Process::timeout(15)->run([
        config('media.ffmpeg'), '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
        '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate='.$rate.':duration='.$duration, '-c:v', 'mpeg4', $path,
    ])->throw();
    $upload = new UploadedFile($path, 'short.mp4', 'video/mp4', UPLOAD_ERR_OK, true);
    $file = $this->service->uploadFile($upload, $this->user, $this->clientId);
    (new GenerateFileThumbnail($file->id, $this->service))->handle();
    $file->refresh();
    $metadata = getimagesizefromstring($this->disk->get($file->thumbnail_path));

    expect($file->thumbnail_pending)->toBeFalse()
        ->and($file->duration)->toBe($duration)
        ->and($metadata[0])->toBe(384)
        ->and($metadata[1])->toBe(216)
        ->and($metadata['mime'])->toBe('image/webp');

    $animation = new Imagick($this->disk->path($file->thumbnail_animated_path));
    $frames = $animation->coalesceImages();

    if ($expectedFrames > 1) {
        $blob = $this->disk->get($file->thumbnail_animated_path);
        $delays = [];

        for ($offset = 12; $offset + 8 <= strlen($blob);) {
            $chunk = substr($blob, $offset, 4);
            $length = unpack('V', substr($blob, $offset + 4, 4))[1];

            if ($chunk === 'ANMF') {
                $delays[] = unpack('V', substr($blob, $offset + 20, 3)."\0")[1];
            }

            $offset += 8 + $length + ($length % 2);
        }

        expect(array_sum($delays))->toBe((int) (min($duration, 6) * 1000))
            ->and(array_unique($delays))->each->toBeIn([62, 63]);
    }

    try {
        expect($animation->getNumberImages())->toBe($expectedFrames)
            ->and($animation->getImageIterations())->toBe(0)
            ->and($this->disk->getVisibility($file->thumbnail_animated_path))->toBe('private');
        $signatures = [];

        foreach ($frames as $frame) {
            expect($frame->getImageWidth())->toBe(384)
                ->and($frame->getImageHeight())->toBe(216)
                ->and($frame->getImageFormat())->toBe('WEBP');
            $signatures[] = $frame->getImageSignature();
        }

        if ($expectedFrames > 1) {
            expect(count(array_unique($signatures)))->toBeGreaterThan(1);
        }
    } finally {
        $frames->clear();
        $animation->clear();
    }

    $this->actingAs($this->user)->get(route('library.index'))->assertInertia(fn (Assert $page) => $page
        ->where('libraryItems.0.thumbnailUrl', route('files.thumbnail', ['uid' => $file->uid]))
        ->where('libraryItems.0.thumbnailAnimatedUrl', route('files.thumbnail.animated', ['uid' => $file->uid]))
        ->where('libraryItems.0.duration', fn ($value) => (float) $value === $duration)
        ->where('libraryItems.0.durationFormatted', FileHelper::formatDuration($duration))
        ->where('libraryItems.0.thumbnailPending', false)
        ->missing('libraryItems.0.src'));
})->with([[1.0, 16, 16], [4.0, 16, 64], [4.5, 16, 72], [5.0, 16, 80], [6.0, 16, 96], [12.0, 16, 96], [0.01, 100, 1]]);

test('long video previews sample 1.5 seconds from the start of each quarter', function () {
    $this->disk->makeDirectory('fixtures');
    $path = $this->disk->path('fixtures/sections.mp4');
    Process::timeout(15)->run([
        config('media.ffmpeg'), '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
        '-f', 'lavfi', '-i', 'color=red:size=64x36:rate=16:duration=3',
        '-f', 'lavfi', '-i', 'color=lime:size=64x36:rate=16:duration=3',
        '-f', 'lavfi', '-i', 'color=blue:size=64x36:rate=16:duration=3',
        '-f', 'lavfi', '-i', 'color=white:size=64x36:rate=16:duration=3',
        '-filter_complex', '[0:v][1:v][2:v][3:v]concat=n=4:v=1:a=0[out]',
        '-map', '[out]', '-c:v', 'mpeg4', $path,
    ])->throw();
    $animation = new Imagick;
    $animation->readImageBlob(FileHelper::generateAnimatedVideoThumbnail($path));
    $frames = $animation->coalesceImages();

    try {
        expect($frames->getNumberImages())->toBe(4);

        foreach ($frames as $index => $frame) {
            $color = $frame->getImagePixelColor(32, 18)->getColor();
            $expected = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 255]][$index];

            expect(abs($color['r'] - $expected[0]))->toBeLessThan(20)
                ->and(abs($color['g'] - $expected[1]))->toBeLessThan(20)
                ->and(abs($color['b'] - $expected[2]))->toBeLessThan(20)
                ->and($frame->getImageDelay() / $frame->getImageTicksPerSecond())->toBe(1.5);
        }
    } finally {
        $frames->clear();
        $animation->clear();
    }
});

test('audio jobs extract embedded artwork and finish normally without artwork', function (bool $artwork) {
    $this->disk->makeDirectory('fixtures');
    $path = $this->disk->path('fixtures/audio.mp3');
    $command = [
        config('media.ffmpeg'), '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
        '-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.2',
    ];

    if ($artwork) {
        $command = [...$command, '-i', $this->upload->getPathname(), '-map', '0:a:0', '-map', '1:v:0', '-c:v', 'copy', '-disposition:v:0', 'attached_pic'];
    }

    Process::timeout(15)->run([...$command, '-c:a', 'libmp3lame', '-id3v2_version', '3', $path])->throw();
    $upload = new UploadedFile($path, 'audio.mp3', 'audio/mpeg', UPLOAD_ERR_OK, true);
    $file = $this->service->uploadFile($upload, $this->user, $this->clientId);
    (new GenerateFileThumbnail($file->id, $this->service))->handle();
    $file->refresh();

    expect($file->thumbnail_pending)->toBeFalse()
        ->and($file->duration)->toBeFloat()->toBeGreaterThanOrEqual(0.2)->toBeLessThan(0.3)
        ->and($file->thumbnail_animated_path)->toBeNull();

    if ($artwork) {
        $metadata = getimagesizefromstring($this->disk->get($file->thumbnail_path));
        expect($metadata['mime'])->toBe('image/webp')
            ->and($metadata[0])->toBe(384)
            ->and($metadata[1])->toBe(192);
    } else {
        expect($file->thumbnail_path)->toBeNull();
    }

    $this->actingAs($this->user)->get(route('library.index'))->assertInertia(fn (Assert $page) => $page
        ->where('libraryItems.0.duration', $file->duration)
        ->where('libraryItems.0.durationFormatted', '00:00'));
})->with([true, false]);

test('animated preview failures keep the static thumbnail and clean up temporary frames', function () {
    $file = $this->service->uploadFile($this->upload, $this->user, $this->clientId);
    $file->update(['mime_type' => 'video/mp4', 'extension' => 'mp4']);
    $directory = null;
    Process::fake(function (PendingProcess $process) use (&$directory) {
        if ($process->command[0] === config('media.ffprobe')) {
            return Process::result(output: '{"streams":[{"duration":"12.0"}]}');
        }

        if (in_array('96', $process->command, true)) {
            $directory = dirname(end($process->command));
            file_put_contents($directory.'/01.png', 'partial frame');

            return Process::result(errorOutput: 'Frame extraction failed.', exitCode: 1);
        }

        return Process::result(output: file_get_contents($this->upload->getPathname()));
    });
    $job = new GenerateFileThumbnail($file->id, $this->service);

    expect(fn () => $job->handle())->toThrow(ProcessFailedException::class);
    expect($directory)->not->toBeNull()
        ->and(is_dir($directory))->toBeFalse()
        ->and($file->fresh()->thumbnail_pending)->toBeTrue();
    $job->failed(new RuntimeException('Attempts exhausted.'));
    $file->refresh();

    expect($file->thumbnail_pending)->toBeFalse()
        ->and($file->duration)->toBe(12.0)
        ->and($file->thumbnail_animated_path)->toBeNull();
    $this->disk->assertExists([$file->path, $file->thumbnail_path]);
    Process::assertRanTimes(fn (PendingProcess $process) => $process->command[0] === config('media.ffprobe'), 1);
});

test('duration detection falls back to container metadata when the stream has no duration', function (string $stream) {
    Process::fake([
        '*' => Process::result(output: '{"streams":[{"duration":"N/A"}],"format":{"duration":"32.75"}}'),
    ]);

    expect(FileHelper::readMediaDuration('/media', $stream))->toBe(32.75);
    Process::assertRan(fn (PendingProcess $process) => $process->command === [
        config('media.ffprobe'), '-v', 'error', '-select_streams', $stream,
        '-show_entries', 'stream=duration:format=duration', '-of', 'json', '/media',
    ]);
})->with(['v:0', 'a:0']);

test('duration probe failures preserve the uploaded original without storing a false duration', function () {
    $file = $this->service->uploadFile($this->upload, $this->user, $this->clientId);
    $file->update(['mime_type' => 'video/mp4', 'extension' => 'mp4']);
    $original = $this->disk->get($file->path);
    Process::fake(['*' => Process::result(errorOutput: 'Invalid media.', exitCode: 1)]);
    $job = new GenerateFileThumbnail($file->id, $this->service);

    expect(fn () => $job->handle())->toThrow(ProcessFailedException::class);
    $job->failed(new RuntimeException('Attempts exhausted.'));
    $file->refresh();

    expect($file->duration)->toBeNull()
        ->and($file->thumbnail_pending)->toBeFalse()
        ->and($this->disk->get($file->path))->toBe($original);
});

test('thumbnail failures leave the original intact and stop pending after final failure', function () {
    $file = $this->service->uploadFile($this->upload, $this->user, $this->clientId);
    $this->disk->put($file->path, 'invalid image content');
    $job = unserialize(serialize(new GenerateFileThumbnail($file->id, $this->service)));

    expect(fn () => $job->handle())->toThrow(ImagickException::class);
    expect($file->fresh()->thumbnail_pending)->toBeTrue();
    $job->failed(new RuntimeException('Attempts exhausted.'));
    $file->refresh();

    expect($file->thumbnail_pending)->toBeFalse()
        ->and($file->thumbnail_path)->toBeNull()
        ->and($this->disk->get($file->path))->toBe('invalid image content');
});

test('jobs for deleted files finish without writing thumbnails', function () {
    $file = $this->service->uploadFile($this->upload, $this->user, $this->clientId);
    $file->delete();
    (new GenerateFileThumbnail($file->id, $this->service))->handle();

    expect($this->disk->allFiles())->toBe([$file->path]);
});

test('the database queue runs the dispatched thumbnail job', function () {
    Queue::swap($this->queueManager);
    config(['queue.default' => 'database']);
    $file = $this->service->uploadFile($this->upload, $this->user, $this->clientId);
    $this->assertDatabaseCount('jobs', 1);
    expect($file->fresh()->thumbnail_path)->toBeNull();

    Artisan::call('queue:work', ['connection' => 'database', '--once' => true, '--sleep' => 0, '--tries' => 1]);

    $this->assertDatabaseCount('jobs', 0);
    $this->assertDatabaseCount('failed_jobs', 0);
    $file->refresh();
    expect($file->thumbnail_pending)->toBeFalse();
    $this->disk->assertExists($file->thumbnail_path);
});
