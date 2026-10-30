<?php

use App\Models\User;

test('removed account settings endpoints return not found', function (string $method, string $uri) {
    $user = User::factory()->create();
    $originalAttributes = $user->fresh()->getAttributes();

    $response = $this->actingAs($user)->call($method, $uri);

    $response->assertNotFound();
    $this->assertModelExists($user);
    expect($user->fresh()->getAttributes())->toBe($originalAttributes);
})->with([
    'profile page' => ['GET', '/settings/profile'],
    'profile update' => ['PATCH', '/settings/profile'],
    'account deletion' => ['DELETE', '/settings/profile'],
    'security page' => ['GET', '/settings/security'],
    'password update' => ['PUT', '/settings/password'],
    'settings index' => ['GET', '/settings'],
    'appearance page' => ['GET', '/settings/appearance'],
]);

test('removed settings pages return not found for guests', function (string $uri) {
    $response = $this->get($uri);

    $response->assertNotFound();
})->with(['/settings', '/settings/appearance']);
