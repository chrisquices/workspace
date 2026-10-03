<?php

namespace App\Services;

use App\Helpers\FileHelper;
use App\Helpers\PersonHelper;
use App\Models\Category;
use App\Models\Person;
use App\Support\DirectorySupport;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class PersonService
{
    public static function isValidPersonUid(string $personUid): bool
    {
        return Person::query()
            ->select('id')
            ->where('uid', $personUid)
            ->exists();
    }

    public static function getBreadcrumbs(string $categoryOrPersonUid): array
    {
        $category = Category::query()
            ->select('uid', 'name')
            ->where('uid', $categoryOrPersonUid)
            ->first();
        if ($category) {
            return [['uid' => $category->uid, 'name' => $category->name]];
        }

        $person = Person::query()
            ->select('uid', 'full_name', 'category_id')
            ->where('uid', $categoryOrPersonUid)
            ->first();
        if (! $person) {
            return [];
        }

        $personCategory = Category::find($person->category_id);
        if (! $personCategory) {
            return [];
        }

        return [
            // Category
            ['uid' => $personCategory->uid, 'name' => $personCategory->name],

            // Person
            ['uid' => $person->uid, 'name' => $person->full_name],
        ];
    }

    public static function getSidebarItems(): array
    {
        $categories = Category::query()
            ->select('id', 'uid', 'name')
            ->where('module', 'people')
            ->orderBy('order')
            ->get();

        $result = [];

        foreach ($categories as $category) {
            $result[] = [
                'uid' => $category->uid,
                'name' => $category->name,
                'href' => route('people.show', ['categoryOrPersonUid' => $category->uid]),
                'isCategory' => true,
                'children' => [],
            ];
        }

        return $result;
    }

    public static function getSelectedCategory(string $categoryOrPersonUid): array
    {
        $category = Category::query()
            ->select('uid', 'name')
            ->where('uid', $categoryOrPersonUid)
            ->first()
            ?? Category::query()
                ->select('categories.uid', 'categories.name')
                ->join('people', 'people.category_id', '=', 'categories.id')
                ->where('people.uid', $categoryOrPersonUid)
                ->firstOrFail();

        return [
            'uid' => $category->uid,
            'name' => $category->name,
        ];
    }

    public static function getPeople(string $categoryUid): array
    {
        $categoryId = CategoryService::getCategoryIdByUid($categoryUid);

        return Person::query()
            ->select('uid', 'full_name', 'emails', 'phone_numbers', 'socials', 'birth_date', 'origin', 'notes')
            ->where('category_id', $categoryId)
            ->get()
            ->map(function ($person) {
                return PersonHelper::formatPerson($person);
            })
            ->values()
            ->toArray();
    }

    public static function getPerson(string $personUid): ?array
    {
        $person = Person::query()
            ->select('uid', 'full_name', 'emails', 'phone_numbers', 'socials', 'birth_date', 'origin', 'notes')
            ->where('uid', $personUid)
            ->first();

        return $person ? PersonHelper::formatPerson($person) : null;
    }

    public static function storePerson(string $categoryUid, string $fullName, ?array $emails = null, ?array $phoneNumbers = null, ?array $socials = null, ?string $birthDate = null, ?string $origin = null, ?string $notes = null, ?UploadedFile $photo = null): array
    {
        $uid = Str::uuid()->toString();

        try {
            if ($photo && $photo->getSize() > 0) {
                $systemDirectories = DirectorySupport::getSystemDirectories();
                $thumbPath = $systemDirectories['THUMBS_DIR']."/{$uid}";
                FileHelper::generateImageThumbnail($photo->get(), $thumbPath);
            }

            $categoryId = CategoryService::getCategoryIdByUid($categoryUid);

            Person::create([
                'uid' => $uid,
                'category_id' => $categoryId,
                'full_name' => $fullName,
                'emails' => $emails,
                'phone_numbers' => $phoneNumbers,
                'socials' => $socials,
                'birth_date' => $birthDate,
                'origin' => $origin,
                'notes' => $notes,
            ]);

            return ['success' => true, 'message' => 'Person saved successfully'];
        } catch (\Throwable $e) {
            Log::error('[PersonService] storePerson error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to save person'];
        }
    }

    public static function updatePerson(string $uid, string $fullName, ?array $emails = null, ?array $phoneNumbers = null, ?array $socials = null, ?string $birthDate = null, ?string $origin = null, ?string $notes = null, ?UploadedFile $photo = null): array
    {
        try {
            if ($photo && $photo->getSize() > 0) {
                $systemDirectories = DirectorySupport::getSystemDirectories();
                $thumbPath = $systemDirectories['THUMBS_DIR']."/{$uid}";
                FileHelper::generateImageThumbnail($photo->get(), $thumbPath);
            }

            $updated = Person::query()
                ->where('uid', $uid)
                ->update([
                    'full_name' => $fullName,
                    'emails' => $emails,
                    'phone_numbers' => $phoneNumbers,
                    'socials' => $socials,
                    'birth_date' => $birthDate,
                    'origin' => $origin,
                    'notes' => $notes,
                ]);

            if (! $updated) {
                return ['success' => false, 'message' => 'Person not found'];
            }

            return ['success' => true, 'message' => 'Person updated successfully'];
        } catch (\Throwable $e) {
            Log::error('[PersonService] updatePerson error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to update person'];
        }
    }

    public static function movePerson(string $personUid, string $newCategoryUid): array
    {
        try {
            $categoryId = CategoryService::getCategoryIdByUid($newCategoryUid);

            $updated = Person::query()
                ->where('uid', $personUid)
                ->update([
                    'category_id' => $categoryId,
                ]);

            if (! $updated) {
                return ['success' => false, 'message' => 'Person not found'];
            }

            return ['success' => true, 'message' => 'Person moved successfully'];
        } catch (\Throwable $e) {
            Log::error('[PersonService] movePerson error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to move person'];
        }
    }

    public static function deletePerson(string $personUid): array
    {
        try {
            $person = Person::where('uid', $personUid)->delete();

            if (! $person) {
                return ['success' => false, 'message' => 'Person not found'];
            }

            return ['success' => true, 'message' => 'Person deleted successfully'];
        } catch (\Throwable $e) {
            Log::error('[PersonService] deletePerson error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to delete person'];
        }
    }
}
