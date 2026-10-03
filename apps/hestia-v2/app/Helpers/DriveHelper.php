<?php

namespace App\Helpers;

use App\Models\File;

class DriveHelper
{
    public static function formatDriveItem(File $driveItem): array
    {
        $uid = $driveItem->uid;
        $name = $driveItem->name;
        $type = $driveItem->is_folder ? 'folder' : MimeHelper::getType($driveItem->mime_type);
        $extension = $driveItem->extension;
        $extensionFormatted = $driveItem->extension ? strtoupper($extension) : null;
        $size = $driveItem->size;
        $sizeFormatted = GeneralHelper::formatSize($size);
        $thumbUrl = FileHelper::getThumbUrl($uid);
        $isFolder = $driveItem->is_folder;
        $metadata = $driveItem->metadata ?? [];
        $updatedAt = $driveItem->updated_at;
        $updatedAtFormatted = $updatedAt->format('Y-m-d H:i:s');

        return [
            'uid' => $uid,
            'name' => $name,
            'type' => $type,
            'extension' => $extension,
            'extensionFormatted' => $extensionFormatted,
            'size' => $size,
            'sizeFormatted' => $sizeFormatted,
            'thumbUrl' => $thumbUrl,
            'isFolder' => $isFolder,
            'metadata' => $metadata,
            'updatedAt' => $updatedAt,
            'updatedAtFormatted' => $updatedAtFormatted,
        ];
    }
}
