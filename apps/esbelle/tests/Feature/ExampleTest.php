<?php

test('home redirects to the library', function () {
    $response = $this->get(route('home'));

    $response->assertRedirect(route('library.index', absolute: false));
});
