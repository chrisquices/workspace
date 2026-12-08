<?php

namespace App\Services;

use App\Helpers\SpaceHelper;
use App\Models\Collection as FileCollection;
use App\Models\File;
use App\Models\Space;
use Illuminate\Database\Eloquent\Collection;

class SpacePageService
{
    public function __construct(private readonly SpaceService $spaceService, private readonly CollectionService $collectionService, private readonly FileService $fileService) {}

    /**
     * @param  array{search: string, sortBy: string, sortDirection: string, types: list<string>}  $filters
     * @return array{spaceRaw: Space, collectionRaw: ?FileCollection, folderRaw: ?File, spacesRaw: Collection<int, Space>, collectionsRaw: Collection<int, FileCollection>, foldersRaw: Collection<int, File>, itemsRaw: Collection<int, File>}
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

        $spacesRaw = $this->spaceService->getSpaces($userId);
        $collectionsRaw = $this->collectionService->getCollections($userId, $spaceRaw->id);
        $foldersRaw = $this->fileService->getFolders($userId, $spaceRaw->id);
        $itemsRaw = new Collection;

        if ($isTrash) {
            $trashRaw = $this->fileService->getTrash(userId: $userId, spaceId: $spaceRaw->id, search: $filters['search'], types: $filters['types'], sortBy: $filters['sortBy'], sortDirection: $filters['sortDirection']);
            $itemsRaw = $trashRaw;
        } elseif ($collectionRaw !== null) {
            $filesRaw = $this->fileService->getFiles(userId: $userId, spaceId: $spaceRaw->id, collectionId: $collectionRaw->id, parentUid: $folderRaw?->uid, search: $filters['search'], types: $filters['types'], sortBy: $filters['sortBy'], sortDirection: $filters['sortDirection']);
            $itemsRaw = $filesRaw;
        }

        return [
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
