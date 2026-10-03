<?php

namespace App\Services;

use App\Models\File;
use App\Models\User;

class StudioService
{
    public function getFilePickerData(int $userId, string $type): array
    {
        $user = User::findOrFail($userId);

        $query = File::query()
            ->where('user_id', $user->getKey())
            ->where('mime_type', 'like', $type.'/%');

        $recentFiles = (clone $query)->latest()->orderByDesc('id')->limit(30)->get();
        $libraryItems = (clone $query)->latest()->orderByDesc('id')->get();

        return [
            'recent' => $recentFiles,
            'library' => $libraryItems,
        ];
    }
}
