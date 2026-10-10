<?php

use Inertia\Testing\AssertableInertia as Assert;

test('the root URL renders home without an account', function (string $method) {
    $this->call($method, '/')
        ->assertOk()
        ->assertInertia(function (Assert $page) {
            return $page->component('home/Index');
        });
})->with(['GET', 'POST']);

test('the former desktop URL is unavailable', function () {
    $this->get('/desktop')->assertNotFound();
});
