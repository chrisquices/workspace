<?php

namespace App\Helpers;

class NoteHelper
{
    public static function formatNote($note)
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
