<?php

use Inertia\Testing\AssertableInertia as Assert;

test('the root URL redirects to code without an account', function (string $method) {
    $this->call($method, '/')
        ->assertRedirectToRoute('code.index');
})->with(['GET', 'POST']);

test('the desktop shell preloads only registered modules without an account', function () {
    $this->get(route('desktop'))
        ->assertOk()
        ->assertInertia(function (Assert $page) {
            return $page->component('Desktop')
                ->where('preloadModules', ['code', 'terminal']);
        });
});
