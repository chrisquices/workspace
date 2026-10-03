<?php

namespace App\Services;

use App\Helpers\KeyHelper;
use App\Models\Category;
use App\Models\Key;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class KeyService
{
    public static function isValidKeyUid(string $keyUid): bool
    {
        return Key::query()
            ->select('id')
            ->where('uid', $keyUid)
            ->exists();
    }

    public static function getSidebarItems(): array
    {
        $categories = Category::query()
            ->select('id', 'uid', 'name')
            ->where('module', 'keys')
            ->orderBy('order')
            ->get();

        $result = [];

        foreach ($categories as $category) {
            $keys = Key::query()
                ->select('uid', 'name')
                ->where('category_id', $category->id)
                ->whereNull('deleted_at')
                ->get();

            $children = [];
            foreach ($keys as $key) {
                $children[] = [
                    'uid' => $key->uid,
                    'name' => $key->name,
                    'href' => route('keys.show', ['categoryOrKeyUid' => $key->uid]),
                    'isCategory' => false,
                    'children' => [],
                ];
            }

            $result[] = [
                'uid' => $category->uid,
                'name' => $category->name,
                'href' => route('keys.show', ['categoryOrKeyUid' => $category->uid]),
                'isCategory' => true,
                'children' => $children,
            ];
        }

        return $result;
    }

    public static function getSelectedCategory(string $categoryOrKeyUid): array
    {
        $category = Category::query()
            ->select('uid', 'name')
            ->where('uid', $categoryOrKeyUid)
            ->first()
            ?? Category::query()
                ->select('categories.uid', 'categories.name')
                ->join('keys', 'keys.category_id', '=', 'categories.id')
                ->where('keys.uid', $categoryOrKeyUid)
                ->firstOrFail();

        return [
            'uid' => $category->uid,
            'name' => $category->name,
        ];
    }

    public static function getKeys(string $categoryOrKeyUid): array
    {
        $categoryExists = Category::query()
            ->select('id')
            ->where('uid', $categoryOrKeyUid)
            ->first();

        if (! $categoryExists) {
            $key = Key::query()
                ->select('keys.category_id')
                ->where('uid', $categoryOrKeyUid)
                ->first();

            $categoryId = $key->category_id;
        } else {
            $categoryId = $categoryExists->id;
        }

        try {
            return Key::query()
                ->where('category_id', $categoryId)
                ->get()
                ->map(fn ($key) => KeyHelper::formatKey($key))
                ->values()
                ->toArray();

        } catch (\Throwable $e) {
            Log::error('[KeyService] getKeys error', ['error' => $e->getMessage()]);

            return [];
        }
    }

    public static function storeKey(string $categoryUid, array $data): array
    {
        try {
            $categoryId = CategoryService::getCategoryIdByUid($categoryUid);

            if ($categoryId === null) {
                return ['success' => false, 'message' => 'Category not found'];
            }

            $uid = Str::uuid()->toString();

            $fields = collect($data)
                ->mapWithKeys(fn ($v, $k) => [Str::snake($k) => $v])
                ->toArray();

            Key::create([
                'uid' => $uid,
                'category_id' => $categoryId,
                ...$fields,
            ]);

            return ['success' => true, 'message' => 'Key saved successfully', 'uid' => $uid];
        } catch (\Throwable $e) {
            Log::error('[KeyService] storeKey error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to save key'];
        }
    }

    public static function updateKey(string $keyUid, array $data): array
    {
        try {
            $fields = collect($data)
                ->mapWithKeys(fn ($v, $k) => [Str::snake($k) => $v])
                ->toArray();

            $key = Key::where('uid', $keyUid)->firstOrFail();
            $key->fill($fields)->save();

            return ['success' => true, 'message' => 'Key updated successfully'];
        } catch (\Throwable $e) {
            Log::error('[KeyService] updateKey error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to update key'];
        }
    }

    public static function deleteKey(string $keyUid): array
    {
        try {
            Key::where('uid', $keyUid)->delete();

            return ['success' => true, 'message' => 'Key deleted successfully'];
        } catch (\Throwable $e) {
            Log::error('[KeyService] deleteKey error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to delete key'];
        }
    }
}
