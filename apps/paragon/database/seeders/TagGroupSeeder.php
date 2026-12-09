<?php

namespace Database\Seeders;

use App\Services\TagGroupService;
use Illuminate\Database\Seeder;

class TagGroupSeeder extends Seeder
{
    public function __construct(private readonly TagGroupService $tagGroups) {}

    public function run(): void
    {
        $this->tagGroups->seedGroups();
    }
}
