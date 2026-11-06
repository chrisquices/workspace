<?php

namespace Database\Seeders;

use App\Services\StaffService;
use Faker\Factory;
use Illuminate\Database\Seeder;

class StaffSeeder extends Seeder
{
    public function __construct(private readonly StaffService $staffService) {}

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $faker = Factory::create();
        $faker->seed(42);

        for ($index = 0; $index < 100; $index++) {
            $this->staffService->store($faker->uuid(), $faker->firstName(), $faker->lastName(), $faker->randomElement(['active', 'inactive']));
        }
    }
}
