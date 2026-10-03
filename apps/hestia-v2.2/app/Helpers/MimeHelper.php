<?php

namespace App\Helpers;

class MimeHelper
{
    const VALID_MIME_TYPES = [
        // Images
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/avif',
        'image/gif',
        'image/svg+xml',

        // Videos
        'video/mp4',
        'video/x-m4v',
        'video/webm',
        'video/quicktime',
        'video/x-matroska',

        // Audio
        'audio/mpeg',
        'audio/wav',
        'audio/ogg',

        // Documents
        'application/pdf',
        'text/plain',
    ];

    public static function isValidMimeType(string $type): bool
    {
        return in_array($type, self::VALID_MIME_TYPES);
    }

    public static function isImage(string|null $type): bool
    {
        return $type && self::isValidMimeType($type) && str_starts_with($type, 'image/');
    }

    public static function isVideo(string|null $type): bool
    {
        return $type && self::isValidMimeType($type) && str_starts_with($type, 'video/');
    }

    public static function isAudio(string|null $type): bool
    {
        return $type && self::isValidMimeType($type) && str_starts_with($type, 'audio/');
    }

    public static function isPdf(string|null $type): bool
    {
        return $type && self::isValidMimeType($type) && $type === 'application/pdf';
    }

    public static function isTxt(string|null $type): bool
    {
        return $type && self::isValidMimeType($type) && $type === 'text/plain';
    }

    public static function getType(string|null $type): string
    {
        return match(true) {
            self::isImage($type) => 'image',
            self::isVideo($type) => 'video',
            self::isAudio($type) => 'audio',
            self::isPdf($type) => 'pdf',
            self::isTxt($type) => 'txt',
            default => 'file',
        };
    }
}
