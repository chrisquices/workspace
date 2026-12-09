<?php

namespace App\Services;

use App\Models\Tag;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class TagGroupService
{
    public function seedGroups(): void
    {
        $categoryGroups = ['character', 'copyright', 'style', 'rating', 'meta'];

        foreach (self::readGroups() as $index => $group) {
            DB::table('tag_groups')->insertOrIgnore([
                'code' => $group['code'],
                'name' => $group['name'],
                'sort_order' => $index * 1000,
                'category' => in_array($group['code'], $categoryGroups, true) ? $group['code'] : 'general',
            ]);
        }
    }

    /** @param list<array{name: string, category: string, code: string}> $tags */
    public static function storeTags(array $tags): void
    {
        $byCategory = self::byCategory($tags);
        $placements = isset($byCategory['general']) ? self::generalPlacements() : [];

        DB::transaction(function () use ($byCategory, $placements): void {
            $defaultCodes = array_map(self::defaultGroupCode(...), array_keys($byCategory));

            // Lock the defaults before reading existing tags so category writes are serialized.
            $defaultGroups = DB::table('tag_groups')
                ->whereIn('code', $defaultCodes)
                ->orderBy('code')
                ->lockForUpdate()
                ->get(['id', 'code', 'category'])
                ->keyBy('code');
            $generalGroups = DB::table('tag_groups')->where('category', 'general')->pluck('id', 'code');

            foreach ($byCategory as $category => $categoryTags) {
                $defaultGroup = $defaultGroups->get(self::defaultGroupCode($category));

                if ($defaultGroup === null || $defaultGroup->category !== $category) {
                    throw new RuntimeException("Could not find a default tag group for {$category}.");
                }

                foreach (array_chunk($categoryTags, 500) as $batch) {
                    $codes = array_column($batch, 'code');
                    $batchIds = self::idsForCategory($category, $codes);
                    $missingTags = [];

                    foreach ($batch as $tag) {
                        if ($batchIds->has($tag['code'])) {
                            continue;
                        }

                        $placement = $category === 'general' ? ($placements[$tag['code']] ?? null) : null;
                        $groupId = $placement === null ? null : $generalGroups->get($placement['group']);
                        $missingTags[] = [
                            'name' => $tag['name'],
                            'code' => $tag['code'],
                            'tag_group_id' => $groupId ?? $defaultGroup->id,
                            'sort_order' => $groupId === null ? null : ($placement['order'] ?? null),
                        ];
                    }

                    if ($missingTags !== []) {
                        Tag::query()
                            ->insertOrIgnore($missingTags);
                    }
                }
            }
        }, attempts: 3);
    }

    private static function defaultGroupCode(string $category): string
    {
        return $category === 'general' ? 'misc' : $category;
    }

    /**
     * @param  list<array{name: string, category: string, code: string}>  $tags
     * @return list<int>
     */
    public static function tagIds(array $tags): array
    {
        $ids = [];

        foreach (self::byCategory($tags) as $category => $categoryTags) {
            foreach (array_chunk(array_column($categoryTags, 'code'), 500) as $codes) {
                array_push($ids, ...self::idsForCategory($category, $codes)->values());
            }
        }

        return $ids;
    }

    /**
     * @param  list<array{name: string, category: string, code: string}>  $tags
     * @return array<string, list<array{name: string, category: string, code: string}>>
     */
    private static function byCategory(array $tags): array
    {
        $byCategory = [];

        foreach ($tags as $tag) {
            $byCategory[$tag['category']][] = $tag;
        }

        ksort($byCategory);

        return $byCategory;
    }

    /**
     * @param  list<string>  $codes
     * @return Collection<array-key, int>
     */
    private static function idsForCategory(string $category, array $codes): Collection
    {
        return Tag::query()
            ->join('tag_groups', 'tag_groups.id', '=', 'tags.tag_group_id')
            ->where('tag_groups.category', $category)
            ->whereIn('tags.code', $codes)
            ->pluck('tags.id', 'tags.code');
    }

    /** @return array<array-key, array{group: string, order: int|null}> */
    private static function generalPlacements(): array
    {
        $placements = [];

        foreach (self::readGroups() as $group) {
            foreach ($group['tags'] as $code => $order) {
                $placements[$code] = [
                    'group' => $group['code'],
                    'order' => $order,
                ];
            }
        }

        return $placements;
    }

    /** @return list<array{code: string, name: string, tags: array<array-key, int|null>}> */
    private static function readGroups(): array
    {
        $contents = file_get_contents(database_path('seeders/data/tag-groups.json'));

        if ($contents === false) {
            throw new RuntimeException('Could not read the tag group catalog.');
        }

        return json_decode($contents, true, flags: JSON_THROW_ON_ERROR);
    }

}
