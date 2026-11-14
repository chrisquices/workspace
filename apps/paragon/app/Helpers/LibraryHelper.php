<?php

namespace App\Helpers;

class LibraryHelper
{
    /**
     * @param  array<string, list<string>>  $formats
     * @return list<array{type: string, label: string, formats: list<array{key: string, label: string}>}>
     */
    public static function fileTypeGroups(array $formats): array
    {
        $labels = [
            'image' => 'Images',
            'video' => 'Videos',
            'audio' => 'Audio',
            'document' => 'Documents',
        ];

        $groups = [];

        foreach ($formats as $type => $extensions) {
            $options = [];

            foreach ($extensions as $extension) {
                $options[] = [
                    'key' => 'extension:'.strtolower($extension),
                    'label' => strtoupper($extension),
                ];
            }

            $groups[] = [
                'type' => $type,
                'label' => $labels[$type] ?? ucfirst($type),
                'formats' => $options,
            ];
        }

        return $groups;
    }

    /**
     * @param  array<array-key, array<string, mixed>>  $items
     * @param  list<string>  $types
     * @return list<array<string, mixed>>
     */
    public static function filterItems(array $items, array $types, string $sortBy, string $sortDirection): array
    {
        if ($types !== []) {
            $items = array_filter($items, function (array $item) use ($types): bool {
                $key = $item['type'] === 'folder' ? 'folder' : 'extension:'.strtolower($item['extension']);

                return in_array($key, $types, true);
            });
        }

        usort($items, function (array $left, array $right) use ($sortBy, $sortDirection): int {
            $leftFolder = $left['type'] === 'folder';
            $rightFolder = $right['type'] === 'folder';

            if ($leftFolder !== $rightFolder) {
                return $leftFolder ? -1 : 1;
            }

            if ($leftFolder) {
                return strnatcasecmp($left['name'], $right['name']);
            }

            $comparison = match ($sortBy) {
                'name', 'type' => strnatcasecmp($left[$sortBy], $right[$sortBy]),
                'size' => $left['size'] <=> $right['size'],
                'created_at' => strcmp($left['createdAt'], $right['createdAt']),
            };

            return $sortDirection === 'asc' ? $comparison : -$comparison;
        });

        return $items;
    }

    /**
     * @param  array<array-key, array{name: string, uid: string}>  $folderPath
     * @return list<array{title: string, href: string}>
     */
    public static function generateBreadcrumbs(array $folderPath, string $libraryUid, string $libraryName, bool $isTrash = false): array
    {
        $breadcrumbs = [
            [
                'title' => $libraryName,
                'href' => route('library.index', ['uid' => $libraryUid]),
            ],
        ];

        if ($isTrash) {
            $breadcrumbs[] = [
                'title' => 'Trash',
                'href' => route('library.trash', ['uid' => $libraryUid]),
            ];
        }

        foreach ($folderPath as $folder) {
            $breadcrumbs[] = [
                'title' => $folder['name'],
                'href' => route('library.index', [
                    'uid' => $libraryUid,
                    'folder' => $folder['uid'],
                ]),
            ];
        }

        return $breadcrumbs;
    }
}
