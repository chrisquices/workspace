<?php

use Illuminate\Support\Str;
use Inertia\Inertia;
use Illuminate\Support\Facades\Route;

Route::get('/{section?}/{page?}', function (?string $section = null, ?string $page = null) {
    if ($section === null) {
        return Inertia::render('index/Index');
    }

    abort_unless($page !== null, 404);

    $component = Str::studly($page);
    $componentPath = resource_path("js/pages/{$section}/{$component}.vue");

    abort_unless(is_file($componentPath), 404);

    return Inertia::render("{$section}/{$component}");
})->where([
    'section' => 'components|engines',
    'page' => '[A-Za-z0-9-]+',
])->name('home');
