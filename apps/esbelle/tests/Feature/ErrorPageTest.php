<?php

use Database\Factories\UserFactory;
use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;

test('missing pages show the custom not found page', function (bool $authenticated) {
    if ($authenticated) {
        $this->actingAs(UserFactory::new()->create());
    }

    $response = $this->get('/missing-page');

    $response->assertNotFound()
        ->assertInertia(fn (Assert $page) => $page
            ->component('errors/NotFound')
            ->where('status', 404));
})->with([false, true]);

test('missing pages return an Inertia error page during navigation', function () {
    $response = $this->withHeaders([
        'X-Inertia' => 'true',
        'X-Requested-With' => 'XMLHttpRequest',
        'Accept' => 'text/html, application/xhtml+xml',
    ])->get('/missing-page');

    $response->assertNotFound()
        ->assertHeader('X-Inertia', 'true')
        ->assertJsonPath('component', 'errors/NotFound')
        ->assertJsonPath('props.status', 404);
});

test('server errors show the custom server error page and preserve their status', function (int $status) {
    Route::get('/test-server-error', fn () => abort($status));

    $response = $this->get('/test-server-error');

    $response->assertStatus($status)
        ->assertInertia(fn (Assert $page) => $page
            ->component('errors/ServerError')
            ->where('status', $status));
})->with([500, 502, 503, 504]);

test('server errors return an Inertia error page during navigation', function () {
    Route::get('/test-server-error', fn () => abort(500));

    $response = $this->withHeaders([
        'X-Inertia' => 'true',
        'X-Requested-With' => 'XMLHttpRequest',
        'Accept' => 'text/html, application/xhtml+xml',
    ])->get('/test-server-error');

    $response->assertInternalServerError()
        ->assertHeader('X-Inertia', 'true')
        ->assertJsonPath('component', 'errors/ServerError')
        ->assertJsonPath('props.status', 500);
});

test('unavailable pages preserve the retry after header', function () {
    Route::get('/test-unavailable', fn () => abort(503, '', ['Retry-After' => '60']));

    $response = $this->get('/test-unavailable');

    $response->assertServiceUnavailable()->assertHeader('Retry-After', '60');
});

test('JSON errors retain their JSON response', function (int $status) {
    Route::get('/test-json-error', fn () => abort($status));

    $response = $this->getJson('/test-json-error');

    $response->assertStatus($status)
        ->assertHeader('Content-Type', 'application/json')
        ->assertHeaderMissing('X-Inertia')
        ->assertJsonStructure(['message']);
})->with([404, 500]);

test('API errors retain their JSON response without an accept header', function () {
    $response = $this->get('/api/missing-page');

    $response->assertNotFound()
        ->assertHeader('Content-Type', 'application/json')
        ->assertHeaderMissing('X-Inertia')
        ->assertJsonStructure(['message']);
});

test('other HTTP errors keep their existing response', function () {
    Route::get('/test-forbidden', fn () => abort(403));

    $response = $this->get('/test-forbidden');

    $response->assertForbidden()->assertHeaderMissing('X-Inertia');
});
