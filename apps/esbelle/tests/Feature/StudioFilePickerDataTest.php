<?php

use App\Models\File;
use Database\Factories\UserFactory;
use Illuminate\Support\Str;

test('the studio file picker data requires authentication', function () {
    $this->getJson(route('studio.get-file-picker-data', ['type' => 'image']))->assertUnauthorized();
});

test('the picker returns only the current user images and public metadata', function (string $section) {
    $user = UserFactory::new()->create();
    $image = File::create([
        'uid' => Str::uuid()->toString(),
        'user_id' => $user->id,
        'client_id' => bin2hex(random_bytes(16)),
        'name' => 'portrait.png',
        'extension' => 'png',
        'disk' => 'local',
        'path' => 'private/portrait.png',
        'mime_type' => 'image/png',
        'size' => 2000000,
        'width' => 2880,
        'height' => 5120,
        'created_at' => '2026-09-01 10:00:00',
    ]);

    foreach (['video/mp4', 'audio/mpeg'] as $mimeType) {
        $image->replicate()->fill([
            'uid' => Str::uuid()->toString(),
            'client_id' => bin2hex(random_bytes(16)),
            'mime_type' => $mimeType,
        ])->save();
    }

    $image->replicate()->fill([
        'uid' => Str::uuid()->toString(),
        'client_id' => bin2hex(random_bytes(16)),
        'user_id' => UserFactory::new()->create()->id,
    ])->save();

    $this->actingAs($user)->getJson(route('studio.get-file-picker-data', ['type' => 'image']))
        ->assertOk()
        ->assertJsonCount(1, "data.{$section}")
        ->assertJsonPath('data.library.albums', [])
        ->assertJsonPath("data.{$section}.0.uid", $image->uid)
        ->assertJsonPath("data.{$section}.0.dimensions", '2880 × 5120')
        ->assertJsonPath("data.{$section}.0.sizeFormatted", '2.0 MB')
        ->assertJsonPath("data.{$section}.0.createdAt", '2026-09-01T10:00:00.000000Z')
        ->assertJsonMissingPath("data.{$section}.0.path")
        ->assertJsonMissingPath("data.{$section}.0.disk")
        ->assertJsonMissingPath("data.{$section}.0.user_id");
})->with(['recent', 'library.items']);

test('recent files are limited and stably ordered while library includes all images', function () {
    $user = UserFactory::new()->create();
    $uids = [];

    for ($index = 0; $index < 52; $index++) {
        $uids[] = $uid = Str::uuid()->toString();
        File::create([
            'uid' => $uid,
            'user_id' => $user->id,
            'client_id' => bin2hex(random_bytes(16)),
            'name' => "image-{$index}.png",
            'extension' => 'png',
            'disk' => 'local',
            'path' => "private/{$uid}.png",
            'mime_type' => 'image/png',
            'size' => 1000,
            'created_at' => '2026-09-01 10:00:00',
        ]);
    }

    $this->actingAs($user)->getJson(route('studio.get-file-picker-data', ['type' => 'image']))
        ->assertOk()->assertJsonCount(50, 'data.recent')
        ->assertJsonPath('data.recent.0.uid', $uids[51])
        ->assertJsonPath('data.recent.49.uid', $uids[2])
        ->assertJsonCount(52, 'data.library.items')
        ->assertJsonPath('data.library.items.51.uid', $uids[0]);
});

test('the picker requires a supported file type', function () {
    $this->actingAs(UserFactory::new()->create());
    $this->getJson(route('studio.get-file-picker-data'))
        ->assertUnprocessable()->assertJsonValidationErrors('type');
    $this->getJson(route('studio.get-file-picker-data', ['type' => 'invalid']))
        ->assertUnprocessable()->assertJsonValidationErrors('type');
    $this->getJson(route('studio.get-file-picker-data', ['type' => ['image']]))
        ->assertUnprocessable()->assertJsonValidationErrors('type');
});
