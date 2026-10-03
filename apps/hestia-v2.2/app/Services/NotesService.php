<?php

namespace App\Services;

use App\Helpers\NoteHelper;
use App\Models\Note;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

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

    public static function getNote(string $noteUid): ?array
    {
        $note = Note::query()
            ->select('uid', 'title', 'content', 'updated_at')
            ->where('uid', $noteUid)
            ->whereNull('deleted_at')
            ->first();

        if (!$note) {
            return null;
        }

        return NoteHelper::formatNote($note);
    }

    public static function storeNote(string $categoryUid, string $title, string $content = ''): array
    {
        try {

            $uid = Str::uuid()->toString();
            $categoryId = CategoryService::getCategoryIdByUid($categoryUid);

            Note::create([
                'uid' => $uid,
                'category_id' => $categoryId,
                'title' => trim($title) ?: 'Untitled',
                'content' => $content,
            ]);

            return ['success' => true, 'message' => 'Note created successfully'];
        } catch (Throwable $exception) {
            Log::channel('notes')->error('Note store failed', [
                'method' => 'storeNote()',
                'args' => compact('categoryUid', 'title', 'content'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to create note'];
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
        } catch (Throwable $exception) {
            Log::channel('notes')->error('Note update failed', [
                'method' => 'updateNote()',
                'args' => compact('noteUid', 'title', 'content'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to update note'];
        }
    }

    public static function deleteNote(string $noteUid): array
    {
        try {
            $note = Note::query()
                ->where('uid', $noteUid)
                ->delete();

            if (! $note) {
                return ['success' => false, 'message' => 'Note not found'];
            }

            return ['success' => true, 'message' => 'Note deleted successfully'];
        } catch (Throwable $exception) {
            Log::channel('notes')->error('Note delete failed', [
                'method' => 'deleteNote()',
                'args' => compact('noteUid'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to delete note'];
        }
    }
}
