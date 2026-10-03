<?php

namespace App\Services;

use App\Models\Bookmark;
use App\Models\Category;
use App\Models\Download;
use App\Models\File as FileRecord;
use App\Models\IndexSection;
use App\Models\Key;
use App\Models\Note;
use App\Support\DirectorySupport;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class CategoryService
{
    public static function isValidCategoryUid(string $categoryUid): bool
    {
        return Category::where('uid', $categoryUid)->exists();
    }

    public static function getCategoryIdByUid(string $uid): ?int
    {
        $category = Category::select('id')->where('uid', $uid)->first();

        return $category?->id;
    }

    public static function getCategoryByUid(string $uid): ?Category
    {
        return Category::where('uid', $uid)->first();
    }

    public static function getCategoryByUidOrFileUid(string $categoryOrFileUid): ?Category
    {
        $category = Category::where('uid', $categoryOrFileUid)->first();

        if ($category) {
            return $category;
        }

        $file = FileRecord::where('uid', $categoryOrFileUid)->first();

        if (! $file) {
            return null;
        }

        return Category::find($file->category_id);
    }

    public static function getDefaultCategoryByModule(string $module): array
    {
        $category = Category::query()
            ->where('module', $module)
            ->where('is_default', true)
            ->first();

        if (! $category) {
            return [];
        }

        return [
            'uid' => $category->uid,
            'name' => $category->name,
            'slug' => $category->slug,
            'module' => $category->module,
            'is_default' => (bool) $category->is_default,
        ];
    }

    public static function getCategoriesByModule(string $module): array
    {
        self::ensureDefaultCategoryExistsInAllModules();

        return Category::query()
            ->where('module', $module)
            ->orderBy('order')
            ->get()
            ->map(fn (Category $category) => [
                'uid' => $category->uid,
                'name' => $category->name,
                'slug' => $category->slug,
                'module' => $category->module,
                'is_default' => (bool) $category->is_default,
            ])
            ->values()
            ->toArray();
    }

    public static function storeCategory(string $module, string $name): array
    {
        if (! trim($name)) {
            return ['success' => false, 'message' => 'Category name is required'];
        }

        try {
            Category::create([
                'uid' => Str::uuid()->toString(),
                'name' => $name,
                'slug' => Str::slug($name),
                'module' => $module,
            ]);

            return ['success' => true, 'message' => 'Category created successfully'];
        } catch (\Throwable $e) {
            Log::error('[CategoryService] storeCategory error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to create category in database'];
        }
    }

    public static function updateCategory(string $uid, ?string $name = null, ?int $order = null, ?bool $isDefault = null): array
    {
        if ($name !== null && ! trim($name)) {
            return ['success' => false, 'message' => 'Category name is required'];
        }

        $updates = [];

        if ($name !== null) {
            $updates['name'] = $name;
            $updates['slug'] = Str::slug($name);
        }

        if ($order !== null) {
            $updates['order'] = $order;
        }

        if ($isDefault !== null) {
            $updates['is_default'] = $isDefault;
        }

        if (empty($updates)) {
            return ['success' => false, 'message' => 'No fields to update'];
        }

        $existing = Category::where('uid', $uid)->first();

        if (! $existing) {
            return ['success' => false, 'message' => 'Category not found'];
        }

        $rollbackFs = null;

        if ($name !== null) {
            $newSlug = Str::slug($name);

            if ($newSlug !== $existing->slug) {
                $systemDirectories = DirectorySupport::getSystemDirectories();
                $dataDir = $systemDirectories['DATA_DIR'];
                $oldFullPath = $dataDir.'/'.$existing->module.'/'.$existing->slug;
                $newFullPath = $dataDir.'/'.$existing->module.'/'.$newSlug;

                if (is_dir($newFullPath)) {
                    return ['success' => false, 'message' => 'A category with that name already exists on disk'];
                }

                if (is_dir($oldFullPath)) {
                    try {
                        rename($oldFullPath, $newFullPath);
                        $rollbackFs = fn () => rename($newFullPath, $oldFullPath);
                    } catch (\Throwable $e) {
                        Log::error('[CategoryService] Failed to rename category directory', ['error' => $e->getMessage()]);

                        return ['success' => false, 'message' => 'Failed to rename category directory on disk'];
                    }
                }
            }
        }

        try {
            $existing->update($updates);

            return ['success' => true, 'message' => 'Category updated successfully'];
        } catch (\Throwable $e) {
            Log::error('[CategoryService] updateCategory error', ['error' => $e->getMessage()]);

            if ($rollbackFs) {
                ($rollbackFs)();
            }

            return ['success' => false, 'message' => 'Failed to update category in database'];
        }
    }

    public static function reorderCategory(string $uid, string $direction): array
    {
        $category = Category::where('uid', $uid)->first();

        if (! $category) {
            return ['success' => false, 'message' => 'Category not found'];
        }

        $siblings = Category::where('module', $category->module)
            ->orderBy('order')
            ->get();

        $index = $siblings->search(fn ($c) => $c->uid === $uid);

        $swapIndex = $direction === 'up' ? $index - 1 : $index + 1;

        if ($swapIndex < 0 || $swapIndex >= $siblings->count()) {
            return ['success' => false, 'message' => 'Cannot move category in that direction'];
        }

        $swap = $siblings[$swapIndex];

        [$category->order, $swap->order] = [$swap->order, $category->order];

        $category->save();
        $swap->save();

        return ['success' => true, 'message' => 'Category reordered successfully'];
    }

    public static function updateCategoryView(string $uid, string $view): array
    {
        $category = Category::where('uid', $uid)->first();

        if (! $category) {
            return ['success' => false, 'message' => 'Category not found'];
        }

        $category->update(['data' => array_merge($category->data ?? [], ['view' => $view])]);

        return ['success' => true, 'message' => 'Category view updated successfully'];
    }

    public static function deleteCategory(string $uid): array
    {
        try {
            $category = Category::where('uid', $uid)->first();

            if (! $category) {
                return ['success' => false, 'message' => 'Category not found'];
            }

            $moduleCategories = Category::where('module', $category->module)->get();

            if ($moduleCategories->count() <= 1) {
                return ['success' => false, 'message' => 'Cannot delete the last category in a module'];
            }

            $hasChildren = Bookmark::where('category_id', $category->id)->exists()
                || Download::where('category_id', $category->id)->exists()
                || FileRecord::where('category_id', $category->id)->exists()
                || IndexSection::where('category_id', $category->id)->exists()
                || Key::where('category_id', $category->id)->exists()
                || Note::where('category_id', $category->id)->exists();

            if ($hasChildren) {
                return ['success' => false, 'message' => 'Delete child records first'];
            }

            $wasDefault = (bool) $category->is_default;

            $category->delete();

            if ($wasDefault) {
                $remaining = $moduleCategories->first(fn (Category $c) => $c->uid !== $uid);

                if ($remaining) {
                    $remaining->update(['is_default' => true]);
                }
            }

            return ['success' => true, 'message' => 'Category deleted successfully'];
        } catch (\Throwable $e) {
            Log::error('[CategoryService] deleteCategory error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to delete category in database'];
        }
    }

    public static function ensureOneCategoryExistsInAllModules(): void
    {
        $modules = ['drive', 'gallery', 'theater', 'music', 'notes', 'keys', 'bookmarks', 'people'];

        foreach ($modules as $module) {
            $count = Category::query()
                ->where('module', $module)
                ->count();

            if ($count === 0) {
                Category::create([
                    'uid' => Str::uuid()->toString(),
                    'name' => 'Default',
                    'slug' => Str::slug('Default'),
                    'module' => $module,
                    'is_default' => true,
                ]);
            }
        }
    }

    public static function ensureDefaultCategoryExistsInAllModules(): void
    {
        $modules = Category::query()
            ->select('module')
            ->distinct()
            ->pluck('module');

        foreach ($modules as $module) {
            $hasDefault = Category::query()
                ->where('module', $module)
                ->where('is_default', true)
                ->exists();

            if (! $hasDefault) {
                Category::query()
                    ->where('module', $module)
                    ->orderBy('created_at')
                    ->first()
                    ?->update(['is_default' => true]);
            }
        }
    }
}
