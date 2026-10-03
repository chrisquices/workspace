<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(UserSeeder::class);
        $this->call(SettingSeeder::class);
        $this->call(CategorySeeder::class);

        if (app()->environment('demo')) {
            $this->call(BookmarkSeeder::class);
            $this->call(ContactSeeder::class);
            $this->call(KeySeeder::class);
            $this->call(NoteSeeder::class);
        }
    }
}
