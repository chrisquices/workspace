<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(UserSeeder::class);
        $this->call(PreferenceSeeder::class);
        $this->call(CategorySeeder::class);

        $this->call(BookmarkSeeder::class);
        $this->call(IndexSectionSeeder::class);
        $this->call(PersonSeeder::class);
        $this->call(KeySeeder::class);
        $this->call(NoteSeeder::class);
    }
}
