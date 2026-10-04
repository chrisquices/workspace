<?php

use App\Models\PreferredModel;
use Database\Seeders\PreferredModelSeeder;

test('the preferred model seeder can run repeatedly without duplicate favorites', function () {
    $this->seed(PreferredModelSeeder::class);

    $this->seed(PreferredModelSeeder::class);

    $this->assertDatabaseHas('preferred_models', [
        'provider_id' => 'openrouter',
        'model_id' => 'openai/gpt-6-luna',
        'name' => 'GPT-6 Luna',
    ]);
    $this->assertDatabaseCount('preferred_models', 1);
});

test('the preferred model seeder refreshes its display name and preserves other favorites', function () {
    $preferredModel = PreferredModel::create([
        'provider_id' => 'openrouter',
        'model_id' => 'openai/gpt-6-luna',
        'name' => 'Old name',
    ]);
    $otherModel = PreferredModel::create([
        'provider_id' => 'other-provider',
        'model_id' => 'other-model',
        'name' => 'Other model',
    ]);

    $this->seed(PreferredModelSeeder::class);

    $this->assertDatabaseHas('preferred_models', [
        'id' => $preferredModel->id,
        'name' => 'GPT-6 Luna',
    ]);
    $this->assertModelExists($otherModel);
    $this->assertDatabaseCount('preferred_models', 2);
});
