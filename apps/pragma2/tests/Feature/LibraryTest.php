<?php

use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('guests are redirected to login when opening the library', function () {
    $this->get(route('library'))->assertRedirect(route('login'));
});

test('authenticated users can view the recording library', function () {
    $this->withoutVite();
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('library'))
        ->assertInertia(fn (Assert $page) => $page->component('library/Index'));
});
