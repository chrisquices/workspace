<?php

namespace Database\Seeders;

use App\Models\PreferredModel;
use Illuminate\Database\Seeder;

class PreferredModelSeeder extends Seeder
{
    public function run(): void
    {
        $preferredModels = [
            [
                'provider_id' => 'openrouter',
                'model_id' => 'openai/gpt-6-luna',
                'name' => 'GPT-6 Luna',
            ],
        ];

        foreach ($preferredModels as $preferredModel) {
            PreferredModel::updateOrCreate([
                'provider_id' => $preferredModel['provider_id'],
                'model_id' => $preferredModel['model_id'],
            ], [
                'name' => $preferredModel['name'],
            ]);
        }
    }
}
