<?php

namespace App\Helpers;

class SpaceHelper
{
    public static function getPrefix(?string $uid): ?string
    {
        if ($uid === null) {
            return null;
        }

        return explode('-', $uid, 2)[0];
    }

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
     * @param  array<array-key, array{name: string, uid: string}>  $folderPath
     * @return list<array{title: string, href: string}>
     */
    public static function generateBreadcrumbs(array $folderPath, string $spaceUid, string $spaceName, ?string $collectionUid = null, ?string $collectionName = null, bool $isTrash = false): array
    {
        $breadcrumbs = [
            [
                'title' => $spaceName,
                'href' => route('spaces.show', [
                    'spaceUid' => 'sp-'.$spaceUid,
                ]),
            ],
        ];

        if ($collectionUid !== null) {
            $breadcrumbs[] = [
                'title' => $collectionName,
                'href' => route('spaces.show', [
                    'spaceUid' => 'co-'.$collectionUid,
                ]),
            ];
        }

        if ($isTrash) {
            $breadcrumbs[] = [
                'title' => 'Trash',
                'href' => route('spaces.trash', [
                    'spaceUid' => 'sp-'.$spaceUid,
                ]),
            ];
        }

        foreach ($folderPath as $folder) {
            $breadcrumbs[] = [
                'title' => $folder['name'],
                'href' => route('spaces.show', [
                    'spaceUid' => 'fo-'.$folder['uid'],
                ]),
            ];
        }

        return $breadcrumbs;
    }
}
