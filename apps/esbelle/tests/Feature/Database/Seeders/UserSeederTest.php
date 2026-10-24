<?php

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\UserSeeder;
use Illuminate\Support\Facades\Hash;

test('the database seeder creates the default user and 100 factory users', function () {
    $this->seed(DatabaseSeeder::class);

    $this->assertDatabaseCount('users', 101);
    $this->assertDatabaseCount('preferences', 101);
    $user = User::where('email', 'esbelle@gmail.com')->sole();
    $this->assertDatabaseHas('users', [
        'id' => $user->id,
        'name' => 'Default User',
        'is_admin' => false,
    ]);
    expect(password_get_info($user->password)['algoName'])->not->toBe('unknown');
    expect($user->created_at)->not->toBeNull();
    expect($user->updated_at)->not->toBeNull();
});

test('seeding again preserves the existing account and password', function () {
    $this->seed(UserSeeder::class);
    $user = User::sole();
    $user->update([
        'name' => 'Updated User',
        'password' => 'updated-test-password',
    ]);

    $this->seed(UserSeeder::class);

    $this->assertDatabaseCount('users', 1);
    $this->assertDatabaseHas('users', [
        'id' => $user->id,
        'name' => 'Updated User',
    ]);
    expect(Hash::check('updated-test-password', $user->fresh()->password))->toBeTrue();
});
