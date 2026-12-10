<?php

namespace App\Http\Resources\File;

use App\Helpers\FileHelper;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class FileResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $file = $this->resource;

        // UID
        $uid = $file->uid;
        $collectionUid = $file->collection?->uid;

        // Name
        $name = $file->name;

        // Children
        $children = $this->whenLoaded('children', function () use ($file, $request): array {
            return self::collection(resource: $file->children)->resolve(request: $request);
        });

        // Extension
        $extension = $file->extension;

        // MIME Type
        $mimeType = $file->mime_type;

        // Type
        $type = match (true) {
            $file->mime_type === 'inode/directory' => 'folder',
            str_starts_with($file->mime_type, 'image/') => 'image',
            str_starts_with($file->mime_type, 'video/'), in_array($file->extension, ['mp4', 'mov'], true) => 'video',
            str_starts_with($file->mime_type, 'audio/'), in_array($file->extension, ['mp3', 'wav', 'ogg'], true) => 'audio',
            default => 'file',
        };

        // Thumbnail URL
        $thumbnailUrl = $file->thumbnail_path
            ? route('files.thumbnail', [
                'uid' => $uid,
            ])
            : null;

        // Folder preview thumbnails
        $previewFiles = $this->whenLoaded('previewFiles', function ($previews): array {
            return $previews->map(function ($preview): string {
                return route('files.thumbnail', [
                    'uid' => $preview->uid,
                ]);
            })->all();
        }, []);

        // Thumbnail Animated URL
        $thumbnailAnimatedUrl = $type === 'video' && $file->thumbnail_animated_path
            ? route('files.thumbnail-animated', [
                'uid' => $uid,
            ])
            : null;

        // Thumbnail Pending
        $thumbnailPending = $file->thumbnail_pending;

        // Supports Thumbnail
        $supportsThumbnail = $file->supports_thumbnail;

        // Size
        $size = $file->size;
        $sizeFormatted = FileHelper::formatSize($size);

        // Duration
        $duration = $file->duration;
        $durationFormatted = $duration !== null ? FileHelper::formatDuration($duration) : null;
        $artist = $file->artist;

        // Dimensions
        $width = $file->width;
        $height = $file->height;
        $dimensions = $width && $height ? $width.' × '.$height : null;

        // Resolutions
        $resolutions = $type === 'image' ? FileHelper::imageResolutions($width, $height) : [];

        // Date
        $createdAt = $file->created_at->toISOString();
        $createdAtFormatted = $file->created_at->format('M j, Y');

        // Source
        $source = 'Upload';

        // Tags
        $tags = $this->whenLoaded('tags', function () use ($file): array {
            return $file->tags->map->only(['name', 'category'])->uniqueStrict()->values()->all();
        }, []);
        $tagStatus = $file->tag_status;
        $tagStatusFormatted = $tagStatus !== null ? ucfirst($tagStatus) : null;

        // Metadata
        $metadata = [
            'type' => ucfirst($type),
            ...($type !== 'folder' ? [
                'format' => strtoupper($extension) ?: $mimeType,
            ] : []),
            'size' => $sizeFormatted,
            ...($dimensions !== null ? [
                'dimensions' => $dimensions,
            ] : []),
            ...($durationFormatted !== null ? [
                'duration' => $durationFormatted,
            ] : []),
            'created' => $createdAtFormatted,
        ];

        return [

            // UID
            'uid' => $uid,
            'collectionUid' => $collectionUid,

            // Name
            'name' => $name,

            // Children
            'children' => $children,

            // Extension
            'extension' => $extension,

            // MIME Type
            'mimeType' => $mimeType,

            // Type
            'type' => $type,

            // Thumbnail URL
            'thumbnailUrl' => $thumbnailUrl,

            // Folder preview thumbnails
            'previewFiles' => $previewFiles,

            // Thumbnail Animated URL
            'thumbnailAnimatedUrl' => $thumbnailAnimatedUrl,

            // Thumbnail Pending
            'thumbnailPending' => $thumbnailPending,

            // Supports Thumbnail
            'supportsThumbnail' => $supportsThumbnail,

            // Size
            'size' => $size,
            'sizeFormatted' => $sizeFormatted,

            // Duration
            'duration' => $duration,
            'durationFormatted' => $durationFormatted,

            // Artist
            'artist' => $artist,

            // Dimensions
            'width' => $width,
            'height' => $height,
            'dimensions' => $dimensions,

            // Resolutions
            'resolutions' => $resolutions,

            // Created At
            'createdAt' => $createdAt,
            'createdAtFormatted' => $createdAtFormatted,

            // Source
            'source' => $source,

            // Tags
            'tags' => $tags,
            'tagStatus' => $tagStatus,
            'tagStatusFormatted' => $tagStatusFormatted,

            // Metadata
            'metadata' => $metadata,
        ];
    }
}
