<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('guests are redirected to the login page', function () {
    $response = $this->get(route('join'));

    $response->assertRedirect(route('login'));
});

test('authenticated users can view the join session page', function () {
    $this->withoutVite();
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('join'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('join/Index'));
});
