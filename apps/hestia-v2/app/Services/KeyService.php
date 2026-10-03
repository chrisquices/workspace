<?php

namespace App\Services;

use App\Helpers\KeyHelper;
use App\Models\Category;
use App\Models\Key;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class KeyService
{
    public static function isValidKeyUid(string $keyUid): bool
    {
        return Key::query()
            ->select('id')
            ->where('uid', $keyUid)
            ->exists();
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
                ->firstOrFail();

            $categoryId = $key->category_id;
        } else {
            $categoryId = $categoryExists->id;
        }

        return Key::query()
            ->where('category_id', $categoryId)
            ->get()
            ->map(fn ($key) => KeyHelper::formatKey($key))
            ->values()
            ->toArray();
    }

    public static function getKey(string $keyUid): ?array
    {
        $key = Key::query()
            ->where('uid', $keyUid)
            ->first();

        if (! $key) {
            return null;
        }

        return KeyHelper::formatKey($key);
    }

    public static function storeKey(string $categoryUid, array $data): array
    {
        try {
            $categoryId = CategoryService::getCategoryIdByUid($categoryUid);

            $uid = Str::uuid()->toString();

            $fields = collect($data)
                ->mapWithKeys(fn ($v, $k) => [Str::snake($k) => $v])
                ->toArray();

            Key::create([
                'uid' => $uid,
                'category_id' => $categoryId,
                ...$fields,
            ]);

            return ['success' => true, 'message' => 'Key created successfully', 'uid' => $uid];
        } catch (Throwable $exception) {
            Log::channel('keys')->error('Key store failed', [
                'method' => 'storeKey()',
                'args' => compact('categoryUid', 'data'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to create key'];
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
        } catch (Throwable $exception) {
            Log::channel('keys')->error('Key update failed', [
                'method' => 'updateKey()',
                'args' => compact('keyUid', 'data'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to update key'];
        }
    }

    public static function deleteKey(string $keyUid): array
    {
        try {
            Key::where('uid', $keyUid)->delete();

            return ['success' => true, 'message' => 'Key deleted successfully'];
        } catch (Throwable $exception) {
            Log::channel('keys')->error('Key delete failed', [
                'method' => 'deleteKey()',
                'args' => compact('keyUid'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to delete key'];
        }
    }
}
