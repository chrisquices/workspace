<?php

use App\Helpers\FileHelper;
use App\Models\File;
use App\Models\User;
use Database\Factories\UserFactory;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(fn () => Queue::fake());

test('guests are redirected to the login page', function () {
    $response = $this->get(route('library.index'));
    $response->assertRedirect(route('login'));
});

test('authenticated users can visit the library', function () {
    $user = UserFactory::new()->create();
    $this->actingAs($user);

    $response = $this->get(route('library.index'));
    $response->assertInertia(fn (Assert $page) => $page
        ->component('library/Index')
        ->where('libraryItems', [])
        ->missing('uploadUrl'));
});

test('upload configuration is shared with the frontend from backend configuration', function () {
    config([
        'uploads.extensions' => ['png', 'txt'],
        'uploads.max_size' => 2 * 1024 * 1024,
        'uploads.max_files' => 3,
    ]);

    $this->actingAs(UserFactory::new()->create())->get(route('library.index'))
        ->assertInertia(fn (Assert $page) => $page->where('config.upload', [
            'extensions' => ['png', 'txt'],
            'maxSize' => 2 * 1024 * 1024,
            'maxFiles' => 3,
        ]));
});

test('the library lists only its owner files newest first with stable ordering', function () {
    $user = UserFactory::new()->create();
    $createFile = fn (User $owner, string $name, string $createdAt): File => File::create([
        'uid' => Str::uuid()->toString(),
        'user_id' => $owner->id,
        'client_id' => bin2hex(random_bytes(16)),
        'name' => $name,
        'extension' => 'png',
        'disk' => 'local',
        'path' => 'private/'.$name,
        'mime_type' => 'image/png',
        'size' => 2000000,
        'created_at' => $createdAt,
    ]);
    $oldest = $createFile($user, 'oldest.png', '2026-09-01 10:00:00');
    $second = $createFile($user, 'second.png', '2026-09-02 10:00:00');
    $newest = $createFile($user, 'newest.png', '2026-09-02 10:00:00');
    $createFile(UserFactory::new()->create(), 'other-user.png', '2026-09-03 10:00:00');

    $this->actingAs($user)->get(route('library.index'))->assertInertia(fn (Assert $page) => $page
        ->has('libraryItems', 3)
        ->where('libraryItems.0', [
            'uid' => $newest->uid,
            'name' => 'newest.png',
            'extension' => 'png',
            'mimeType' => 'image/png',
            'type' => 'photo',
            'thumbnailUrl' => null,
            'thumbnailAnimatedUrl' => null,
            'thumbnailPending' => false,
            'size' => 2000000,
            'sizeFormatted' => '2.0 MB',
            'duration' => null,
            'durationFormatted' => null,
            'width' => null,
            'height' => null,
            'dimensions' => null,
            'resolutions' => [],
            'createdAt' => '2026-09-02T10:00:00.000000Z',
            'createdAtFormatted' => 'Sep 2, 2026',
            'source' => 'Upload',
        ])
        ->where('libraryItems.1.uid', $second->uid)
        ->where('libraryItems.2.uid', $oldest->uid));
});

test('library media without persistent thumbnails use a type and no image URL', function (string $extension, string $mimeType, string $type) {
    $user = UserFactory::new()->create();
    File::create([
        'uid' => Str::uuid()->toString(),
        'user_id' => $user->id,
        'client_id' => bin2hex(random_bytes(16)),
        'name' => 'media.'.$extension,
        'extension' => $extension,
        'disk' => 'local',
        'path' => 'private/media.'.$extension,
        'mime_type' => $mimeType,
        'size' => 2000,
    ]);

    $this->actingAs($user)->get(route('library.index'))->assertInertia(fn (Assert $page) => $page
        ->has('libraryItems', 1)
        ->where('libraryItems.0.type', $type)
        ->where('libraryItems.0.mimeType', $mimeType)
        ->where('libraryItems.0.thumbnailUrl', null)
        ->where('libraryItems.0.thumbnailAnimatedUrl', null)
        ->missing('libraryItems.0.src')
        ->where('libraryItems.0.sizeFormatted', '2.0 KB'));
})->with([
    ['png', 'image/png', 'image'],
    ['jpg', 'image/jpeg', 'image'],
    ['mp4', 'video/mp4', 'video'],
    ['mp4', 'application/mp4', 'video'],
    ['mov', 'video/quicktime', 'video'],
    ['mp3', 'audio/mpeg', 'audio'],
    ['wav', 'audio/x-wav', 'audio'],
    ['oga', 'audio/ogg', 'audio'],
    ['bin', 'application/octet-stream', 'file'],
]);

test('successful uploads appear in the library response after redirect', function () {
    Storage::fake('local');
    $user = UserFactory::new()->create();
    $source = UploadedFile::fake()->createWithContent('photo.png', base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jC0YAAAAASUVORK5CYII='));
    $upload = new UploadedFile($source->getPathname(), 'photo.png', 'image/png', UPLOAD_ERR_OK, true);

    $this->actingAs($user)->from(route('library.index'))
        ->post(route('uploads.store'), ['file' => $upload, 'clientId' => bin2hex(random_bytes(16))])
        ->assertRedirect(route('library.index'))->assertSessionHasNoErrors();

    $file = File::sole();
    $this->get(route('library.index'))->assertInertia(fn (Assert $page) => $page
        ->component('library/Index')
        ->has('libraryItems', 1)
        ->where('libraryItems.0.uid', $file->uid)
        ->where('libraryItems.0.name', 'photo.png')
        ->where('libraryItems.0.thumbnailPending', true)
        ->where('libraryItems.0.thumbnailUrl', null));

    $file->update(['thumbnail_path' => 'users/'.$user->id.'/thumbs/'.$file->uid.'.webp', 'thumbnail_pending' => false]);
    $this->get(route('library.index'))->assertInertia(fn (Assert $page) => $page
        ->where('libraryItems.0.thumbnailPending', false)
        ->where('libraryItems.0.thumbnailUrl', route('files.thumbnail', ['uid' => $file->uid])));
});

test('library file sizes use decimal units and always show one decimal place', function (int $bytes, string $formatted) {
    expect(FileHelper::formatSize($bytes))->toBe($formatted);
})->with([
    [0, '0.0 B'],
    [999, '999.0 B'],
    [1000, '1.0 KB'],
    [2000000, '2.0 MB'],
    [2250000, '2.3 MB'],
    [2000000000, '2.0 GB'],
]);

test('guests are not given an upload URL', function () {
    $this->get(route('login'))->assertInertia(fn (Assert $page) => $page
        ->component('auth/Login')
        ->missing('uploadUrl'));
});
