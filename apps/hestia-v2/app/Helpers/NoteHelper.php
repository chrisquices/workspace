<?php

namespace App\Helpers;

use App\Models\Note;

class NoteHelper
{
    public static function formatNote(Note $note): array
    {
        $uid = $note->uid;
        $title = $note->title;
        $content = $note->content ?? '';
        $updatedAt = $note->updated_at?->toISOString();
        $updatedAtFormatted = $note->updated_at?->toDateTimeString() ?? '';

        return [
            'uid' => $uid,
            'title' => $title,
            'content' => $content,
            'updatedAt' => $updatedAt,
            'updatedAtFormatted' => $updatedAtFormatted,
        ];
    }
}
