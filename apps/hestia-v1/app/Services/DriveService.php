<?php

namespace App\Services;

class DriveService
{
    public static function getBreadcrumbs(string $categoryOrFolderUid): array
    {
        return FileService::getBreadcrumbs($categoryOrFolderUid);
    }

    public static function getSidebarItems(): array
    {
        return FileService::getSidebarItems('drive');
    }

    public static function getDriveItems(string $categoryOrFolderUid): array
    {
        return FileService::getModuleItems(
            categoryOrFolderUid: $categoryOrFolderUid
        );
    }
}
