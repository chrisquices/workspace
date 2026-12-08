<?php

namespace Database\Seeders;

use App\Helpers\TagHelper;
use App\Services\FileTagService;
use Illuminate\Database\Seeder;
use RuntimeException;

class TagSeeder extends Seeder
{
    public function __construct(private readonly FileTagService $tagService) {}

    public function run(): void
    {
        $contents = file_get_contents(database_path('seeders/pixai-tags.json'));

        if ($contents === false) {
            throw new RuntimeException('Could not read the PixAI tag catalog.');
        }

        $catalog = json_decode($contents, true, flags: JSON_THROW_ON_ERROR);
        $tags = [];

        foreach ($catalog['categories'] as $group) {
            $category = $group['name'];

            if ($group['offset'] !== count($tags)) {
                throw new RuntimeException('The PixAI tag catalog has an invalid category offset.');
            }

            foreach ($group['tags'] as $name) {
                $code = TagHelper::normalizeCode($name);
                $key = $category.':'.$code;

                if ($code === '' || isset($tags[$key])) {
                    throw new RuntimeException('The PixAI tag catalog contains an empty or duplicate label.');
                }

                $tags[$key] = [
                    'name' => TagHelper::formatName($code),
                    'category' => $category,
                    'code' => $code,
                ];
            }
        }

        if ($tags === [] || count($tags) !== $catalog['num_classes']) {
            throw new RuntimeException('The PixAI tag catalog is incomplete.');
        }

        $this->tagService->importCatalog(array_values($tags));
    }
}
