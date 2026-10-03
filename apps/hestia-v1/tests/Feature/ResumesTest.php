<?php

use App\Models\Resume;
use App\Models\User;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

test('guests are redirected from resumes index', function () {
    auth()->logout();
    $this->get(route('resumes.index'))->assertRedirect(route('login'));
});

test('can view resumes index', function () {
    $this->get(route('resumes.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('Resumes/Index'));
});

test('index returns list of resumes', function () {
    Resume::factory()->count(3)->create();

    $this->get(route('resumes.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Resumes/Index')
            ->has('resumes', 3)
            ->where('selectedResume', null)
        );
});

test('can view a selected resume', function () {
    $resume = Resume::factory()->create();

    $this->get(route('resumes.show', $resume->uid))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Resumes/Index')
            ->where('selectedResume.uid', $resume->uid)
        );
});

test('show returns 404 for nonexistent resume', function () {
    $this->get(route('resumes.show', 'nonexistent-uid'))
        ->assertNotFound();
});

test('can store a resume', function () {
    $this->post(route('resumes.store'), ['name' => 'My Resume'])
        ->assertRedirect();

    $this->assertDatabaseHas('resumes', ['name' => 'My Resume']);
});

test('store fails without a name', function () {
    $this->post(route('resumes.store'), [])
        ->assertSessionHasErrors(['name']);
});

test('can rename a resume', function () {
    $resume = Resume::factory()->create(['name' => 'Old Name']);

    $this->post(route('resumes.rename', $resume->uid), ['name' => 'New Name'])
        ->assertRedirect();

    $this->assertDatabaseHas('resumes', ['uid' => $resume->uid, 'name' => 'New Name']);
});

test('rename fails without a name', function () {
    $resume = Resume::factory()->create();

    $this->post(route('resumes.rename', $resume->uid), [])
        ->assertSessionHasErrors(['name']);
});

test('can duplicate a resume', function () {
    $resume = Resume::factory()->withData()->create(['name' => 'Original']);

    $this->post(route('resumes.duplicate', $resume->uid))
        ->assertRedirect();

    $this->assertDatabaseHas('resumes', ['name' => 'Original (Copy)']);
    $this->assertSame(2, Resume::count());
});

test('can delete a resume', function () {
    $resume = Resume::factory()->create();

    $this->post(route('resumes.delete', $resume->uid))
        ->assertRedirect();

    $this->assertDatabaseMissing('resumes', ['uid' => $resume->uid]);
});

test('can save resume data', function () {
    $resume = Resume::factory()->create();
    $data = ['personal' => ['name' => 'John Doe'], 'summary' => 'Test summary'];

    $this->post(route('resumes.save', $resume->uid), [
        'data' => json_encode($data),
    ])->assertRedirect();

    $this->assertDatabaseHas('resumes', ['uid' => $resume->uid]);
    $saved = Resume::where('uid', $resume->uid)->value('data');
    $this->assertSame('John Doe', $saved['personal']['name']);
});

test('save fails without data', function () {
    $resume = Resume::factory()->create();

    $this->post(route('resumes.save', $resume->uid), [])
        ->assertSessionHasErrors(['data']);
});

test('save returns 404 for nonexistent resume', function () {
    $this->post(route('resumes.save', 'nonexistent-uid'), [
        'data' => json_encode([]),
    ])->assertNotFound();
});
