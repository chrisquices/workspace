<?php

namespace App\Services;

use App\Helpers\SpaceHelper;
use App\Models\Collection as FileCollection;
use App\Models\File;
use App\Models\Space;
use Closure;
use Illuminate\Database\Eloquent\Collection;

class SpacePageService
{
    public function __construct(private readonly SpaceService $spaceService, private readonly CollectionService $collectionService, private readonly FileService $fileService) {}

    /**
     * @param  array{search: string, sortBy: string, sortDirection: string, types: list<string>}  $filters
     * @return array{spaceId: int, spaceRaw: Space, collectionRaw: ?FileCollection, folderRaw: ?File, spacesRaw: Closure(): Collection<int, Space>, collectionsRaw: Closure(): Collection<int, FileCollection>, foldersRaw: Closure(): Collection<int, File>, itemsRaw: Closure(): Collection<int, File>}
     */
    public function getPageData(int $userId, string $uid, bool $isTrash, array $filters): array
    {
        $folderRaw = null;
        $collectionRaw = null;

        switch (SpaceHelper::getPrefix($uid)) {
            case 'sp':
                $spaceRaw = $this->spaceService->getSpace($userId, $uid);
                break;
            case 'co':
                $collectionRaw = $this->collectionService->getCollection($userId, $uid);
                $spaceRaw = $collectionRaw->space;
                break;
            case 'fo':
                $folderRaw = $this->fileService->getFolder($userId, $uid);
                $collectionRaw = $folderRaw->collection;
                $spaceRaw = $collectionRaw->space;
                break;
            default:
                abort(404);
        }

        $spaceId = $spaceRaw->id;
        $collectionId = $collectionRaw?->id;
        $parentUid = $folderRaw?->uid;

        $spacesRaw = function () use ($userId): Collection {
            $spacesRaw = $this->spaceService->getSpaces($userId);

            return $spacesRaw;
        };
        $collectionsRaw = function () use ($userId, $spaceId): Collection {
            $collectionsRaw = $this->collectionService->getCollections($userId, $spaceId);

            return $collectionsRaw;
        };
        $foldersRaw = function () use ($userId, $spaceId): Collection {
            $foldersRaw = $this->fileService->getFolders($userId, $spaceId);

            return $foldersRaw;
        };
        $itemsRaw = function () use ($userId, $spaceId, $collectionId, $parentUid, $isTrash, $filters): Collection {
            if ($isTrash) {
                $trashRaw = $this->fileService->getTrash(userId: $userId, spaceId: $spaceId, search: $filters['search'], types: $filters['types'], sortBy: $filters['sortBy'], sortDirection: $filters['sortDirection']);

                return $trashRaw;
            }

            $filesRaw = $this->fileService->getFiles(userId: $userId, spaceId: $spaceId, collectionId: $collectionId, parentUid: $parentUid, search: $filters['search'], types: $filters['types'], sortBy: $filters['sortBy'], sortDirection: $filters['sortDirection']);

            return $filesRaw;
        };

        return [
            'spaceId' => $spaceId,
            'spaceRaw' => $spaceRaw,
            'collectionRaw' => $collectionRaw,
            'folderRaw' => $folderRaw,
            'spacesRaw' => $spacesRaw,
            'collectionsRaw' => $collectionsRaw,
            'foldersRaw' => $foldersRaw,
            'itemsRaw' => $itemsRaw,
        ];
    }
}
