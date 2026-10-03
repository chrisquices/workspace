<?php

use App\Models\Bookmark;
use App\Models\Category;
use App\Models\User;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
    $this->category = Category::factory()->default()->create(['module' => 'bookmarks']);
});

test('guests are redirected from bookmarks', function () {
    auth()->logout();
    $this->get(route('bookmarks.redirect-to-index'))->assertRedirect(route('login'));
});

test('redirects to default category', function () {
    $this->get(route('bookmarks.redirect-to-index'))
        ->assertRedirect(route('bookmarks.index', $this->category->uid));
});

test('can view bookmarks index', function () {
    $this->get(route('bookmarks.index', $this->category->uid))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('Bookmarks/Index'));
});

test('redirects back when category uid not found', function () {
    $this->get(route('bookmarks.index', 'nonexistent-uid'))
        ->assertRedirect(route('bookmarks.redirect-to-index'));
});

test('can store a bookmark', function () {
    Http::fake(['*' => Http::response('<html><title>Example Site</title></html>', 200)]);

    $this->post(route('bookmarks.store'), ['url' => 'https://example.com'])
        ->assertRedirect();

    $this->assertDatabaseHas('bookmarks', [
        'url' => 'https://example.com',
        'deleted_at' => null,
    ]);
});

test('store fails with invalid url', function () {
    $this->post(route('bookmarks.store'), ['url' => 'not-a-url'])
        ->assertSessionHasErrors(['url']);
});

test('store fails with missing url', function () {
    $this->post(route('bookmarks.store'), [])
        ->assertSessionHasErrors(['url']);
});

test('can delete a bookmark', function () {
    $bookmark = Bookmark::factory()->create(['category_id' => $this->category->id]);

    $this->post(route('bookmarks.delete'), ['uid' => $bookmark->uid])
        ->assertRedirect();

    $this->assertNotNull(
        Bookmark::withTrashed()->where('uid', $bookmark->uid)->value('deleted_at'),
    );
});

test('can delete multiple bookmarks', function () {
    $bookmarks = Bookmark::factory()->count(3)->create(['category_id' => $this->category->id]);
    $uids = $bookmarks->pluck('uid')->all();

    $this->post(route('bookmarks.delete-multiple'), ['uids' => $uids])
        ->assertRedirect();

    foreach ($uids as $uid) {
        $this->assertNotNull(
            Bookmark::withTrashed()->where('uid', $uid)->value('deleted_at'),
        );
    }
});

test('can move a bookmark to another category', function () {
    $targetCategory = Category::factory()->create(['module' => 'bookmarks']);
    $bookmark = Bookmark::factory()->create(['category_id' => $this->category->id]);

    $this->post(route('bookmarks.move'), [
        'uid' => $bookmark->uid,
        'targetUid' => $targetCategory->uid,
    ])->assertRedirect();

    $this->assertEquals(
        $targetCategory->id,
        Bookmark::where('uid', $bookmark->uid)->value('category_id'),
    );
});

test('can restore last deleted bookmarks', function () {
    $bookmark = Bookmark::factory()->deleted()->create(['category_id' => $this->category->id]);

    $this->post(route('bookmarks.restore-last-deleted'))
        ->assertRedirect();

    $this->assertNull(
        Bookmark::withTrashed()->where('uid', $bookmark->uid)->value('deleted_at'),
    );
});

test('restore returns error when no deleted bookmarks', function () {
    $this->post(route('bookmarks.restore-last-deleted'))
        ->assertRedirect()
        ->assertSessionHasErrors();
});
