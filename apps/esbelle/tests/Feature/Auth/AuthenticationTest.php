<?php

use Database\Factories\UserFactory;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

test('login screen can be rendered', function () {
    $response = $this->get(route('login'));

    $response->assertOk();
});

test('authenticated users visiting login are redirected to the library', function () {
    $user = UserFactory::new()->create();

    $this->actingAs($user)->get(route('login'))
        ->assertRedirect(route('library.index'));
});

test('users can authenticate using the login screen', function () {
    $user = UserFactory::new()->create();

    $response = $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('library.index', absolute: false));
});

test('users can not authenticate with invalid password', function () {
    $user = UserFactory::new()->create();

    $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'wrong-password',
    ]);

    $this->assertGuest();
});

test('users can logout', function () {
    $user = UserFactory::new()->create();

    $response = $this->actingAs($user)->post(route('logout'));

    $response->assertRedirect(route('home'));

    $this->assertGuest();
});

test('users are rate limited', function () {
    $user = UserFactory::new()->create();

    RateLimiter::increment(md5('login'.implode('|', [$user->email, '127.0.0.1'])), amount: 5);

    $response = $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'wrong-password',
    ]);

    $response->assertTooManyRequests();
});

test('users can log in with an uppercase email and remember their session', function () {
    $user = UserFactory::new()->create(['email' => 'login@example.com']);

    $response = $this->withSession(['url.intended' => '/library?source=test'])
        ->post(route('login.store'), [
            'email' => 'LOGIN@example.com',
            'password' => 'password',
            'remember' => true,
        ]);

    $response->assertRedirect('/library?source=test');
    $response->assertCookie(Auth::guard('web')->getRecallerName());
    $this->assertAuthenticatedAs($user);
});

test('an unknown email cannot authenticate', function () {
    $response = $this->post(route('login.store'), [
        'email' => 'missing@example.com',
        'password' => 'password',
    ]);

    $response->assertSessionHasErrors(['email' => trans('auth.failed')]);
    $this->assertGuest();
});

test('login respects the password rehash setting', function (bool $rehash) {
    config(['hashing.rehash_on_login' => $rehash]);
    $user = UserFactory::new()->create();
    config(['hashing.bcrypt.rounds' => 5]);
    Hash::forgetDrivers();

    $response = $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $response->assertRedirect('/library');
    $this->assertAuthenticatedAs($user);
    expect(Hash::needsRehash($user->fresh()->password))->toBe(! $rehash);
})->with([true, false]);
