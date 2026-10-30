<?php

use App\Models\Setting;
use Inertia\Testing\AssertableInertia as Assert;

test('settings opens without an account and reuses the app settings', function () {
    foreach (range(1, 2) as $visit) {
        $this->get(route('settings.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('settings/Index')
                ->where('settings.theme', null)
                ->where('settings.editor', null));
    }

    $this->assertDatabaseCount('settings', 1);
});

test('the selected editor persists without changing the theme', function (string $editor) {
    $setting = Setting::create([
        'theme' => 'dark',
        'editor' => null,
    ]);

    $this->patch(route('settings.editor.update'), [
        'editor' => $editor,
        'theme' => 'light',
    ])
        ->assertRedirectToRoute('settings.index')
        ->assertSessionHasNoErrors();

    $this->assertDatabaseCount('settings', 1);
    $this->assertDatabaseHas('settings', [
        'id' => $setting->id,
        'editor' => $editor,
        'theme' => 'dark',
    ]);
    $this->get(route('settings.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/Index')
            ->where('settings.editor', $editor)
            ->where('settings.theme', 'dark'));
})->with(['phpstorm', 'vscode', 'cursor']);

test('invalid editor selections do not overwrite the saved editor', function (mixed $editor) {
    Setting::create([
        'editor' => 'vscode',
    ]);

    $this->from(route('settings.index'))
        ->patch(route('settings.editor.update'), [
            'editor' => $editor,
        ])
        ->assertSessionHasErrors('editor');

    $this->assertDatabaseHas('settings', [
        'editor' => 'vscode',
    ]);
    $this->assertDatabaseCount('settings', 1);
})->with(['unsupported', null, [['cursor']]]);
