<?php

use App\Models\Category;
use App\Models\Key;
use App\Models\User;
use Illuminate\Support\Facades\DB;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
    $this->category = Category::factory()->default()->create(['module' => 'keys']);
    $this->session(['keys_unlocked_at' => now()->timestamp]);
});

// region --- Auth & Access ----------------------------------------------------------------------------------------

test('guests are redirected from keys index', function () {
    auth()->logout();
    $this->get(route('keys.index'))->assertRedirect(route('login'));
});

test('redirects to default category', function () {
    $this->get(route('keys.index'))
        ->assertRedirect(route('keys.show', $this->category->uid));
});

test('can view keys show page when unlocked', function () {
    $this->get(route('keys.show', $this->category->uid))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('Keys/Index'));
});

// endregion

// region --- Vault ------------------------------------------------------------------------------------------------

test('vault status returns unlocked state', function () {
    $this->getJson(route('keys.vault.status'))
        ->assertOk()
        ->assertJsonFragment(['unlocked' => true]);
});

test('vault status returns locked state when session expired', function () {
    $this->session(['keys_unlocked_at' => now()->timestamp - 400]);

    $this->getJson(route('keys.vault.status'))
        ->assertOk()
        ->assertJsonFragment(['unlocked' => false]);
});

test('vault unlock succeeds with correct password', function () {
    $this->postJson(route('keys.vault.unlock'), [
        'password' => 'password',
        'categoryUid' => $this->category->uid,
    ])->assertOk()->assertJsonStructure(['keys', 'sidebarItems', 'remainingSeconds']);
});

test('vault unlock fails with wrong password', function () {
    $this->postJson(route('keys.vault.unlock'), [
        'password' => 'wrongpassword',
        'categoryUid' => $this->category->uid,
    ])->assertStatus(422);
});

// endregion

// region --- Store Key --------------------------------------------------------------------------------------------

test('can store a password key', function () {
    $this->post(route('keys.store'), [
        'categoryUid' => $this->category->uid,
        'type' => 'password',
        'name' => 'GitHub',
        'url' => 'https://github.com',
        'user' => 'user@example.com',
        'password' => 'secret123',
    ])->assertRedirect();

    $key = Key::where('category_id', $this->category->id)->first();
    expect($key)->not->toBeNull();
    expect($key->name)->toBe('GitHub');
    expect($key->user)->toBe('user@example.com');
    expect($key->password)->toBe('secret123');
    expect($key->type)->toBe('password');
});

test('can store a bank account key', function () {
    $this->post(route('keys.store'), [
        'categoryUid' => $this->category->uid,
        'type' => 'bank_account',
        'name' => 'My Bank',
        'bankName' => 'First National Bank',
        'accountNumber' => '123456789',
        'routingNumber' => '987654321',
        'accountType' => 'Checking',
    ])->assertRedirect();

    $key = Key::where('category_id', $this->category->id)->first();
    expect($key->type)->toBe('bank_account');
    expect($key->bank_name)->toBe('First National Bank');
    expect($key->account_number)->toBe('123456789');
});

test('can store a credit card key', function () {
    $this->post(route('keys.store'), [
        'categoryUid' => $this->category->uid,
        'type' => 'credit_card',
        'name' => 'Visa',
        'cardholderName' => 'Jane Doe',
        'number' => '4111111111111111',
        'expiryMonth' => '12',
        'expiryYear' => '2028',
        'cvv' => '123',
    ])->assertRedirect();

    $key = Key::where('category_id', $this->category->id)->first();
    expect($key->type)->toBe('credit_card');
    expect($key->cardholder_name)->toBe('Jane Doe');
    expect($key->cvv)->toBe('123');
});

test('can store an api key', function () {
    $this->post(route('keys.store'), [
        'categoryUid' => $this->category->uid,
        'type' => 'api_key',
        'name' => 'OpenAI',
        'key' => 'sk-abc123',
        'url' => 'https://api.openai.com',
    ])->assertRedirect();

    $key = Key::where('category_id', $this->category->id)->first();
    expect($key->type)->toBe('api_key');
    expect($key->key)->toBe('sk-abc123');
});

test('can store a secret note key', function () {
    $this->post(route('keys.store'), [
        'categoryUid' => $this->category->uid,
        'type' => 'secret_note',
        'name' => 'My Note',
        'note' => 'Super secret information',
    ])->assertRedirect();

    $key = Key::where('category_id', $this->category->id)->first();
    expect($key->type)->toBe('secret_note');
    expect($key->note)->toBe('Super secret information');
});

test('store fails without required name', function () {
    $this->post(route('keys.store'), [
        'categoryUid' => $this->category->uid,
        'type' => 'password',
    ])->assertSessionHasErrors(['name']);
});

test('store fails with invalid type', function () {
    $this->post(route('keys.store'), [
        'categoryUid' => $this->category->uid,
        'type' => 'invalid_type',
        'name' => 'Test',
    ])->assertSessionHasErrors(['type']);
});

test('store fails with invalid category uid', function () {
    $this->post(route('keys.store'), [
        'categoryUid' => 'nonexistent-uid',
        'type' => 'password',
        'name' => 'Test',
    ])->assertSessionHasErrors(['categoryUid']);
});

// endregion

// region --- Update Key -------------------------------------------------------------------------------------------

test('can update a key', function () {
    $key = Key::create([
        'uid' => fake()->uuid(),
        'category_id' => $this->category->id,
        'type' => 'password',
        'name' => 'Original Name',
        'user' => 'original@example.com',
        'password' => 'oldpassword',
    ]);

    $this->post(route('keys.update'), [
        'keyUid' => $key->uid,
        'type' => 'password',
        'name' => 'Updated Name',
        'user' => 'new@example.com',
        'password' => 'newpassword',
    ])->assertRedirect();

    $key->refresh();
    expect($key->name)->toBe('Updated Name');
    expect($key->user)->toBe('new@example.com');
    expect($key->password)->toBe('newpassword');
});

test('update fails with invalid key uid', function () {
    $this->post(route('keys.update'), [
        'keyUid' => 'nonexistent-uid',
        'type' => 'password',
        'name' => 'Test',
    ])->assertSessionHasErrors(['keyUid']);
});

// endregion

// region --- Delete Key -------------------------------------------------------------------------------------------

test('can delete a key', function () {
    $key = Key::create([
        'uid' => fake()->uuid(),
        'category_id' => $this->category->id,
        'type' => 'password',
        'name' => 'To Delete',
    ]);

    $this->post(route('keys.delete'), ['keyUid' => $key->uid])
        ->assertRedirect();

    $this->assertDatabaseMissing('keys', ['uid' => $key->uid]);
});

test('delete fails with invalid key uid', function () {
    $this->post(route('keys.delete'), ['keyUid' => 'nonexistent-uid'])
        ->assertSessionHasErrors(['keyUid']);
});

// endregion

// region --- Encryption -------------------------------------------------------------------------------------------

test('sensitive fields are encrypted at rest', function () {
    $key = Key::create([
        'uid' => fake()->uuid(),
        'category_id' => $this->category->id,
        'type' => 'password',
        'name' => 'Test Key',
        'password' => 'mysecretpassword',
        'user' => 'user@example.com',
    ]);

    $rawPassword = DB::table('keys')->where('uid', $key->uid)->value('password');
    expect($rawPassword)->not->toBe('mysecretpassword');
    expect($rawPassword)->toBeString();

    $key->refresh();
    expect($key->password)->toBe('mysecretpassword');
    expect($key->user)->toBe('user@example.com');
});

test('all encrypted field types decrypt correctly', function () {
    $key = Key::create([
        'uid' => fake()->uuid(),
        'category_id' => $this->category->id,
        'type' => 'credit_card',
        'name' => 'My Card',
        'cardholder_name' => 'Jane Doe',
        'number' => '4111111111111111',
        'expiry_month' => '12',
        'expiry_year' => '2028',
        'cvv' => '123',
    ]);

    $key->refresh();
    expect($key->cardholder_name)->toBe('Jane Doe');
    expect($key->number)->toBe('4111111111111111');
    expect($key->cvv)->toBe('123');
});

test('null fields are stored as null', function () {
    $key = Key::create([
        'uid' => fake()->uuid(),
        'category_id' => $this->category->id,
        'type' => 'secret_note',
        'name' => 'Note',
        'note' => 'My secret',
    ]);

    $key->refresh();
    expect($key->password)->toBeNull();
    expect($key->bank_name)->toBeNull();
});

// endregion
