<?php

namespace Database\Seeders;

use App\Models\Preference;
use Illuminate\Database\Seeder;

class PreferenceSeeder extends Seeder
{
    public function run(): void
    {
        $preferences = [
            [
                'user_id' => 1,
                'secondary_currency_code' => null,
                'theme' => 'harmonia',
            ],
        ];

        foreach ($preferences as $preference) {
            Preference::insert([
                'user_id' => $preference['user_id'],
                'theme' => $preference['theme'],
                'secondary_currency_code' => $preference['secondary_currency_code'],
            ]);
        }
    }
}
