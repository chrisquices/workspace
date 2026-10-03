<?php

namespace App\Services;

use App\Helpers\NoteHelper;
use App\Models\Category;
use App\Models\Note;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class NotesService
{
    public static function isValidNoteUid(string $noteUid): bool
    {
        return Note::query()
            ->select('id')
            ->where('uid', $noteUid)
            ->whereNull('deleted_at')
            ->exists();
    }

    public static function getSidebarItems()
    {
        $categories = Category::query()
            ->select('id', 'uid', 'name')
            ->where('module', 'notes')
            ->orderBy('order')
            ->get();

        $result = [];

        foreach ($categories as $category) {
            $notes = Note::query()
                ->select('uid', 'title')
                ->where('category_id', $category->id)
                ->whereNull('deleted_at')
                ->get();

            $children = [];
            foreach ($notes as $noteItem) {
                $children[] = [
                    'uid' => $noteItem['uid'],
                    'name' => $noteItem['title'],
                    'href' => route('notes.show', ['categoryOrNoteUid' => $noteItem['uid']]),
                    'isCategory' => false,
                    'children' => [],
                ];
            }

            $result[] = [
                'uid' => $category['uid'],
                'name' => $category['name'],
                'href' => route('notes.show', ['categoryOrNoteUid' => $category['uid']]),
                'isCategory' => true,
                'children' => $children,
            ];
        }

        return $result;
    }

    public static function getSelectedCategory(string $categoryOrNoteUid): array
    {
        $category = Category::query()
            ->select('uid', 'name')
            ->where('uid', $categoryOrNoteUid)
            ->first()
            ?? Category::query()
                ->select('categories.uid', 'categories.name')
                ->join('notes', 'notes.category_id', '=', 'categories.id')
                ->where('notes.uid', $categoryOrNoteUid)
                ->firstOrFail();

        return [
            'uid' => $category->uid,
            'name' => $category->name,
        ];
    }

    public static function getNote(string $noteUid): ?array
    {
        $note = Note::query()
            ->select('uid', 'title', 'content', 'updated_at')
            ->where('uid', $noteUid)
            ->whereNull('deleted_at')
            ->first();

        return $note ? NoteHelper::formatNote($note) : null;
    }

    public static function storeNote(string $categoryUid, string $title, string $content = ''): array
    {
        $uid = Str::uuid()->toString();

        try {

            $categoryId = CategoryService::getCategoryIdByUid($categoryUid);

            Note::create([
                'uid' => $uid,
                'category_id' => $categoryId,
                'title' => trim($title) ?: 'Untitled',
                'content' => $content,
            ]);

            return ['success' => true, 'message' => 'Note saved successfully'];
        } catch (\Throwable $e) {
            Log::error('[NotesService] storeNote error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to save note'];
        }
    }

    public static function updateNote(string $noteUid, string $title, ?string $content = null): array
    {
        try {
            $updated = Note::query()
                ->where('uid', $noteUid)
                ->update([
                    'title' => trim($title),
                    'content' => $content ?? null,
                ]);

            if (! $updated) {
                return ['success' => false, 'message' => 'Note not found'];
            }

            return ['success' => true, 'message' => 'Note updated successfully'];
        } catch (\Throwable $e) {
            Log::error('[NoteService] updateNote error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to update note'];
        }
    }

    public static function moveNote(string $noteUid, string $newCategoryUid): array
    {
        try {
            $categoryId = CategoryService::getCategoryIdByUid($newCategoryUid);

            $updated = Note::query()
                ->where('uid', $noteUid)
                ->update([
                    'category_id' => $categoryId,
                ]);

            if (! $updated) {
                return ['success' => false, 'message' => 'Note not found'];
            }

            return ['success' => true, 'message' => 'Note moved successfully'];
        } catch (\Throwable $e) {
            Log::error('[NotesService] moveNote error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to move note'];
        }
    }

    public static function deleteNote(string $noteUid): array
    {
        try {
            $note = Note::query()
                ->where('uid', $noteUid)
                ->delete();

            if (! $note) {
                return ['success' => false, 'message' => 'Person not found'];
            }

            return ['success' => true, 'message' => 'Person deleted successfully'];
        } catch (\Throwable $e) {
            Log::error('[PersonService] deletePerson error', ['error' => $e->getMessage()]);

            return ['success' => false, 'message' => 'Failed to delete person'];
        }
    }
}
