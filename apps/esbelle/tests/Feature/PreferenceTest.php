<?php

use App\Models\Preference;
use Database\Factories\UserFactory;
use Database\Seeders\PreferenceSeeder;
use Illuminate\Database\QueryException;

test('preferences preserve theme and structured UI settings for their user', function () {
    $user = UserFactory::new()->create();
    $ui = ['library' => ['view' => 'list', 'sort' => 'name']];

    $preferences = $user->preferences()->create([
        'theme' => 'harmonia',
        'ui' => $ui,
    ])->fresh();

    expect($preferences->theme)->toBe('harmonia')
        ->and($preferences->ui)->toBe($ui)
        ->and($preferences->user->is($user))->toBeTrue()
        ->and($user->preferences->is($preferences))->toBeTrue();
});

test('each user can have only one preferences row', function () {
    $user = UserFactory::new()->create();
    $user->preferences()->create();

    expect(fn () => $user->preferences()->create())->toThrow(QueryException::class);
});

test('preference seeding fills missing rows without overwriting saved choices', function () {
    $existingUser = UserFactory::new()->create();
    $newUser = UserFactory::new()->create();
    $ui = ['library' => ['view' => 'list']];
    $existingUser->preferences()->create(['theme' => 'harmonia', 'ui' => $ui]);

    $this->seed(PreferenceSeeder::class);
    $this->seed(PreferenceSeeder::class);

    $this->assertDatabaseCount('preferences', 2);
    expect($existingUser->preferences->theme)->toBe('harmonia')
        ->and($existingUser->preferences->ui)->toBe($ui)
        ->and($newUser->preferences->theme)->toBe('theia-noir')
        ->and($newUser->preferences->ui)->toBeNull();
    expect(Preference::query()->whereNull('created_at')->exists())->toBeFalse();
});
