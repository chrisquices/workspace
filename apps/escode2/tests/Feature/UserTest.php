<?php

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Hash;

test('user writes hash passwords and reject mass assignment of protected attributes', function () {
    $user = User::create([
        'id' => 999,
        'name' => 'Ada',
        'email' => 'ada@example.test',
        'password' => 'plain-secret',
        'remember_token' => 'injected-token',
    ])->refresh();

    expect($user->id)->not->toBe(999);
    expect($user->name)->toBe('Ada');
    expect($user->email)->toBe('ada@example.test');
    expect(Hash::check('plain-secret', $user->password))->toBeTrue();
    expect($user->remember_token)->toBeNull();
});

test('user serialization hides credentials and restores the verification date cast', function () {
    $user = User::factory()->create([
        'email_verified_at' => '2026-10-03 12:00:00',
        'remember_token' => 'private-token',
    ])->refresh();

    expect($user->email_verified_at)->toBeInstanceOf(CarbonImmutable::class);
    expect($user->email_verified_at->format('Y-m-d H:i:s'))->toBe('2026-10-03 12:00:00');
    expect($user->toArray())->not->toHaveKeys(['password', 'remember_token']);
});
