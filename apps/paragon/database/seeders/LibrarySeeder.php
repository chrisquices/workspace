<?php

namespace Database\Seeders;

use App\Services\LibraryService;
use Illuminate\Database\Seeder;

class LibrarySeeder extends Seeder
{
    public function __construct(private readonly LibraryService $libraryService) {}

    public function run(): void
    {
        $this->libraryService->seedDefaults();
    }
}
