<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class PreferenceSeeder extends Seeder
{
    public function run(): void
    {
        foreach (User::query()->select('id')->get() as $user) {
            $user->preferences()->firstOrCreate();
        }
    }
}
