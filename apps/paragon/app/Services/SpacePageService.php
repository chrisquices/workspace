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

    /** @return Collection<int, Space> */
    public function getSpaces(int $userId): Collection
    {
        $spacesRaw = $this->spaceService->getSpaces($userId);
        $collectionsRaw = $this->collectionService->getCollections($userId);
        $foldersByCollection = $this->fileService->getFolders($userId, $collectionsRaw->modelKeys())->groupBy('collection_id');

        foreach ($collectionsRaw as $collection) {
            $collection->setRelation('folders', $foldersByCollection->get($collection->id, new Collection));
        }

        $collectionsBySpace = $collectionsRaw->groupBy('space_id');
        foreach ($spacesRaw as $space) {
            $space->setRelation('collections', $collectionsBySpace->get($space->id, new Collection));
        }

        return $spacesRaw;
    }

    /**
     * @return array{spaceId: int, spaceRaw: Space, collectionRaw: ?FileCollection, folderRaw: ?File, spacesRaw: Closure(): Collection<int, Space>, itemsRaw: Closure(): Collection<int, File>}
     */
    public function getPageData(int $userId, string $uid, bool $isTrash, string $search): array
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

        $spacesRaw = fn (): Collection => $this->getSpaces($userId);
        $itemsRaw = function () use ($userId, $spaceId, $collectionId, $parentUid, $isTrash, $search): Collection {
            if ($isTrash) {
                $trashRaw = $this->fileService->getTrash(userId: $userId, spaceId: $spaceId, search: $search);

                return $trashRaw;
            }

            $filesRaw = $this->fileService->getFiles(userId: $userId, spaceId: $spaceId, collectionId: $collectionId, parentUid: $parentUid, search: $search);

            return $filesRaw;
        };

        return [
            'spaceId' => $spaceId,
            'spaceRaw' => $spaceRaw,
            'collectionRaw' => $collectionRaw,
            'folderRaw' => $folderRaw,
            'spacesRaw' => $spacesRaw,
            'itemsRaw' => $itemsRaw,
        ];
    }
}
