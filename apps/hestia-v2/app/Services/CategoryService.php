<?php

namespace App\Services;

use App\Enums\Module;
use App\Helpers\DirectoryHelper;
use App\Models\Bookmark;
use App\Models\Category;
use App\Models\Download;
use App\Models\File;
use App\Models\Key;
use App\Models\Note;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class CategoryService
{
    public static function isValidCategoryUid(Module $module, string $categoryUid): bool
    {
        return Category::query()
            ->where('module', $module->value)
            ->where('uid', $categoryUid)
            ->exists();
    }

    public static function getCategories(Module $module, bool $includeChildren = true): array
    {
        $allCategories = Category::query()
            ->select('id', 'uid', 'name', 'icon', 'data', 'is_default')
            ->where('module', $module->value)
            ->orderBy('order')
            ->get();

        if ($allCategories->isEmpty()) {
            return [];
        }

        $folders = collect();
        $childrenMap = [];

        if ($module === Module::Drive && $includeChildren) {
            $categoryIds = $allCategories->pluck('id');

            $folders = File::query()
                ->select('id', 'uid', 'name', 'category_id', 'parent_id')
                ->where('is_folder', true)
                ->whereIn('category_id', $categoryIds)
                ->get()
                ->keyBy('id');

            foreach ($folders as $folder) {
                if ($folder->parent_id) {
                    $childrenMap[$folder->parent_id][] = $folder;
                }
            }
        }

        $buildFolderTree = function ($folder) use (&$buildFolderTree, &$childrenMap): array {
            $item = [
                'uid' => $folder->uid,
                'name' => $folder->name,
                'url' => route('drive.show', ['categoryOrFolderUid' => $folder->uid]),
                'icon' => 'Folder',
                'data' => $folder->metadata,
                'isDefault' => $folder->is_default,
                'hasChildren' => true,
                'items' => [],
            ];

            if (isset($childrenMap[$folder->id])) {
                $sortedChildren = collect($childrenMap[$folder->id])
                    ->sortBy('name')
                    ->values();

                foreach ($sortedChildren as $child) {
                    $item['items'][] = $buildFolderTree($child);
                }
            }

            return $item;
        };

        return $allCategories
            ->map(function ($category) use ($module, $folders, $buildFolderTree, $includeChildren): array {
                $url = match ($module) {
                    Module::Drive => route('drive.show', ['categoryOrFolderUid' => $category->uid]),
                    Module::Music => route('music.show', ['categoryUid' => $category->uid]),
                    Module::Notes => route('notes.show', ['categoryOrNoteUid' => $category->uid]),
                    Module::Keys => route('keys.show', ['categoryOrKeyUid' => $category->uid]),
                    Module::Bookmarks => route('bookmarks.show', ['categoryUid' => $category->uid]),
                    Module::Contacts => route('contacts.show', ['categoryOrContactUid' => $category->uid]),
                    Module::Index => route('index.show', ['categoryUid' => $category->uid]),
                    Module::Downloads => route('downloads.show', ['categoryUid' => $category->uid]),
                    Module::XAi => route('xai.show', ['categoryUid' => $category->uid]),
                };

                $hasChildren = $module === Module::Drive;

                $items = [];

                if ($module === Module::Drive && $includeChildren) {
                    $rootFolders = $folders
                        ->where('category_id', $category->id)
                        ->whereNull('parent_id')
                        ->sortBy('name')
                        ->values();

                    foreach ($rootFolders as $rootFolder) {
                        $items[] = $buildFolderTree($rootFolder);
                    }
                }

                if ($module === Module::Notes && $includeChildren) {
                    $notes = Note::query()
                        ->where('category_id', $category->id)
                        ->orderBy('title')
                        ->get()
                        ->map(function ($note) {
                            return [
                                'uid' => $note->uid,
                                'name' => $note->title,
                                'url' => route('notes.show', ['categoryOrNoteUid' => $note->uid]),
                                'icon' => 'Notebook',
                                'data' => null,
                                'isDefault' => false,
                                'hasChildren' => false,
                                'items' => [],
                            ];
                        })
                        ->toArray();

                    $items = $notes;
                }

                return [
                    'uid' => $category->uid,
                    'name' => $category->name,
                    'url' => $url,
                    'icon' => $category->icon,
                    'data' => $category->data,
                    'isDefault' => $category->is_default,
                    'hasChildren' => $hasChildren,
                    'items' => $items,
                ];
            })
            ->toArray();
    }

    public static function getCategoryIdByUid(string $uid): int
    {
        $category = Category::select('id')->where('uid', $uid)->firstOrFail();

        return $category->id;
    }

    public static function getDefaultCategoryUidByModule(Module $module): ?string
    {
        $category = Category::query()
            ->where('module', $module->value)
            ->where('is_default', true)
            ->firstOrFail();

        return $category->uid;
    }

    public static function storeCategory(Module $module, string $name): array
    {
        try {
            Category::create([
                'uid' => Str::uuid()->toString(),
                'name' => $name,
                'slug' => Str::slug($name),
                'module' => $module->value,
            ]);

            return ['success' => true, 'message' => 'Category created successfully'];
        } catch (Throwable $exception) {
            Log::channel('categories')->error('Category store failed', [
                'method' => 'storeCategory()',
                'args' => compact('name') + ['module' => $module->value],
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to create category'];
        }
    }

    public static function updateCategory(string $categoryUid, ?string $name = null, ?int $order = null, ?bool $isDefault = null): array
    {
        $rollbackFs = null;

        try {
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

            $existing = Category::where('uid', $categoryUid)->first();

            if (! $existing) {
                return ['success' => false, 'message' => 'Category not found'];
            }

            if ($name !== null) {
                $newSlug = Str::slug($name);

                if ($newSlug !== $existing->slug) {
                    $systemDirectories = DirectoryHelper::getSystemDirectories();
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
                        } catch (Throwable $exception) {
                            Log::channel('categories')->error('Failed to rename category directory', [
                                'method' => 'updateCategory()',
                                'args' => compact('categoryUid', 'name'),
                                'exception' => $exception,
                            ]);

                            return ['success' => false, 'message' => 'Failed to rename category directory on disk'];
                        }
                    }
                }
            }

            $existing->update($updates);

            return ['success' => true, 'message' => 'Category updated successfully'];
        } catch (Throwable $exception) {
            Log::channel('categories')->error('Category update failed', [
                'method' => 'updateCategory()',
                'args' => compact('categoryUid', 'name', 'order', 'isDefault'),
                'exception' => $exception,
            ]);

            if ($rollbackFs) {
                ($rollbackFs)();
            }

            return ['success' => false, 'message' => 'Failed to update category'];
        }
    }

    public static function reorderCategory(string $categoryUid, string $direction): array
    {
        try {
            $category = Category::where('uid', $categoryUid)->first();

            if (! $category) {
                return ['success' => false, 'message' => 'Category not found'];
            }

            $siblings = Category::where('module', $category->module)
                ->orderBy('order')
                ->get();

            $index = $siblings->search(fn ($c) => $c->uid === $categoryUid);

            $swapIndex = $direction === 'up' ? $index - 1 : $index + 1;

            if ($swapIndex < 0 || $swapIndex >= $siblings->count()) {
                return ['success' => false, 'message' => 'Cannot move category in that direction'];
            }

            $swap = $siblings[$swapIndex];

            [$category->order, $swap->order] = [$swap->order, $category->order];

            $category->save();
            $swap->save();

            return ['success' => true, 'message' => 'Category reordered successfully'];
        } catch (Throwable $exception) {
            Log::channel('categories')->error('Category reorder failed', [
                'method' => 'reorderCategory()',
                'args' => compact('categoryUid', 'direction'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to reorder category'];
        }
    }

    public static function updateData(string $categoryUid, string $key, mixed $value): array
    {
        try {
            $category = Category::where('uid', $categoryUid)->first();

            if (! $category) {
                return ['success' => false, 'message' => 'Category not found'];
            }

            $data = $category->data ?? [];
            $data[$key] = $value;

            $category->update(['data' => $data]);

            return ['success' => true, 'message' => 'Category data updated successfully'];
        } catch (Throwable $exception) {
            Log::channel('categories')->error('Category data update failed', [
                'method' => 'updateData()',
                'args' => compact('categoryUid', 'key', 'value'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to update category data'];
        }
    }

    public static function deleteCategory(string $categoryUid): array
    {
        try {
            $category = Category::where('uid', $categoryUid)->first();

            if (! $category) {
                return ['success' => false, 'message' => 'Category not found'];
            }

            $moduleCategories = Category::where('module', $category->module)->get();

            if ($moduleCategories->count() <= 1) {
                return ['success' => false, 'message' => 'Cannot delete the last category in a module'];
            }

            $hasChildren = Bookmark::where('category_id', $category->id)->exists()
                || Download::where('category_id', $category->id)->exists()
                || File::where('category_id', $category->id)->exists()
                || Key::where('category_id', $category->id)->exists()
                || Note::where('category_id', $category->id)->exists();

            if ($hasChildren) {
                return ['success' => false, 'message' => 'Delete child records first'];
            }

            $wasDefault = $category->is_default;

            $category->delete();

            if ($wasDefault) {
                $remaining = $moduleCategories->first(fn (Category $c) => $c->uid !== $categoryUid);

                $remaining?->update(['is_default' => true]);
            }

            return ['success' => true, 'message' => 'Category deleted successfully'];
        } catch (Throwable $exception) {
            Log::channel('categories')->error('Category deletion failed', [
                'method' => 'deleteCategory()',
                'args' => compact('categoryUid'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to delete category'];
        }
    }

    public static function ensureDefaultCategoryExistsForModule(Module $module): void
    {
        $hasDefault = Category::query()
            ->where('module', $module->value)
            ->where('is_default', true)
            ->exists();

        if (! $hasDefault) {
            Category::query()
                ->where('module', $module->value)
                ->orderBy('created_at')
                ->first()
                ?->update(['is_default' => true]);
        }
    }
}
