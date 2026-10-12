<?php

use App\Models\User;
use Database\Factories\UserFactory;
use Illuminate\Auth\Events\Registered;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;

test('registration screen can be rendered', function () {
    $this->withoutVite();

    $this->get(route('register'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('auth/Register')
            ->has('passwordRules'));
});

test('new users can register with a normalized email and hashed password', function () {
    Event::fake([Registered::class]);

    $response = $this->post(route('register.store'), [
        'name' => 'Test User',
        'email' => 'Test@Example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
        'email_verified_at' => now(),
        'is_admin' => true,
    ]);

    $response->assertSessionHasNoErrors()->assertRedirect('/dashboard');
    $this->assertDatabaseHas('users', [
        'name' => 'Test User',
        'email' => 'test@example.com',
        'email_verified_at' => null,
    ]);
    $user = User::where('email', 'test@example.com')->firstOrFail();
    $this->assertAuthenticatedAs($user);
    expect(Hash::check('password', $user->password))->toBeTrue();
    Event::assertDispatched(Registered::class, fn (Registered $event) => $event->user->is($user));
});

test('invalid registration data does not create an account', function (array $data, array $errors) {
    Event::fake([Registered::class]);

    $response = $this->from(route('register'))->post(route('register.store'), $data);

    $response->assertRedirect(route('register'))->assertSessionHasErrors($errors);
    $this->assertGuest();
    $this->assertDatabaseCount('users', 0);
    Event::assertNotDispatched(Registered::class);
})->with([
    'required fields' => [[], ['name', 'email', 'password']],
    'invalid email' => [
        [
            'name' => 'Test User',
            'email' => 'invalid',
            'password' => 'password',
            'password_confirmation' => 'password',
        ],
        [
            'email' => 'The email field must be a valid email address.',
        ],
    ],
    'password confirmation' => [
        [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'password' => 'password',
            'password_confirmation' => 'different',
        ],
        [
            'password' => 'The password field confirmation does not match.',
        ],
    ],
    'short password' => [
        [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'password' => 'short',
            'password_confirmation' => 'short',
        ],
        [
            'password' => 'The password field must be at least 8 characters.',
        ],
    ],
    'long name' => [
        [
            'name' => str_repeat('a', 256),
            'email' => 'test@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
        ],
        [
            'name' => 'The name field must not be greater than 255 characters.',
        ],
    ],
]);

test('an existing email cannot be registered with different capitalization', function () {
    UserFactory::new()->create([
        'email' => 'test@example.com',
    ]);
    Event::fake([Registered::class]);

    $response = $this->post(route('register.store'), [
        'name' => 'Another User',
        'email' => 'TEST@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $response->assertSessionHasErrors([
        'email' => 'The email has already been taken.',
    ]);
    $this->assertGuest();
    $this->assertDatabaseCount('users', 1);
    Event::assertNotDispatched(Registered::class);
});

test('registration returns users to their intended page', function () {
    $response = $this->withSession([
        'url.intended' => '/dashboard?source=test',
    ])
        ->post(route('register.store'), [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
        ]);

    $response->assertRedirect('/dashboard?source=test');
    $this->assertAuthenticated();
});

test('authenticated users cannot open registration or create another account', function () {
    $user = UserFactory::new()->create();

    $this->actingAs($user)->get(route('register'))->assertRedirect('/dashboard');
    $this->post(route('register.store'), [
        'name' => 'Another User',
        'email' => 'another@example.com',
        'password' => 'password',
        'password_confirmation' => 'password',
    ])->assertRedirect('/dashboard');

    $this->assertDatabaseCount('users', 1);
    $this->assertAuthenticatedAs($user);
});
