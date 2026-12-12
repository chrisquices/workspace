<?php

namespace App\Services;

use App\Models\Space;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;
use RuntimeException;
use Throwable;

class SpaceService
{
    public function __construct(private readonly MediaService $mediaService) {}

    /** @return Collection<int, Space> */
    public function getSpaces(int $userId): Collection
    {
        return Space::query()
            ->where('user_id', $userId)
            ->orderBy('name')
            ->orderBy('id')
            ->get();
    }

    public function getFirstSpaceUid(int $userId): ?string
    {
        return Space::query()
            ->where('user_id', $userId)
            ->orderBy('name')
            ->orderBy('id')
            ->value('uid');
    }

    public function getSpace(int $userId, string $uid): Space
    {
        $uidWithoutPrefix = str_starts_with($uid, 'sp-') ? substr($uid, 3) : $uid;

        return Space::query()
            ->where('user_id', $userId)
            ->where('uid', $uidWithoutPrefix)
            ->firstOrFail();
    }

    /** @return array{sourceSpace: Space, destinationSpace: Space} */
    public function getTransferSpaces(int $userId, string $sourceUid, string $destinationUid): array
    {
        $sourceUid = str_starts_with($sourceUid, 'sp-') ? substr($sourceUid, 3) : $sourceUid;
        $destinationUid = str_starts_with($destinationUid, 'sp-') ? substr($destinationUid, 3) : $destinationUid;
        $spaces = Space::query()
            ->where('user_id', $userId)
            ->whereIn('uid', [$sourceUid, $destinationUid])
            ->get()
            ->keyBy('uid');
        $sourceSpace = $spaces->get($sourceUid);
        $destinationSpace = $spaces->get($destinationUid);

        if ($sourceSpace === null || $destinationSpace === null) {
            throw (new ModelNotFoundException)->setModel(Space::class);
        }

        return [
            'sourceSpace' => $sourceSpace,
            'destinationSpace' => $destinationSpace,
        ];
    }

    /** @param list<string> $allowedExtensions */
    public function store(int $userId, string $name, array $allowedExtensions, string $uid): void
    {
        Space::query()
            ->create([
                'uid' => $uid,
                'user_id' => $userId,
                'name' => $name,
                'type' => config('paragon.default_space_type'),
                'icon' => 'Lens',
                'color' => 'blue',
                'allowed_extensions' => $allowedExtensions,
            ]);
    }

    /** @param list<string> $allowedExtensions */
    public function update(
        int $userId,
        string $uid,
        string $name,
        ?string $description,
        string $type,
        array $allowedExtensions,
        ?UploadedFile $profileImage,
        ?UploadedFile $bannerImage,
        bool $removeProfileImage,
        bool $removeBannerImage,
    ): void {
        $images = [];

        try {
            if ($profileImage !== null || $removeProfileImage) {
                $images['profile_image_url'] = $profileImage ? $this->mediaService->store($userId, $profileImage) : null;
            }
            if ($bannerImage !== null || $removeBannerImage) {
                $images['banner_image_url'] = $bannerImage ? $this->mediaService->store($userId, $bannerImage) : null;
            }

            $replaced = DB::transaction(function () use ($userId, $uid, $name, $description, $type, $allowedExtensions, $images): array {
                User::query()
                    ->whereKey($userId)
                    ->lockForUpdate()
                    ->firstOrFail();
                $spaceRaw = $this->getSpace($userId, $uid);
                $replaced = $spaceRaw->only(array_keys($images));

                $spaceRaw->update([
                    'name' => $name,
                    'description' => $description,
                    'type' => $type,
                    'allowed_extensions' => $allowedExtensions,
                    ...$images,
                ]);

                return $replaced;
            }, attempts: 3);
        } catch (Throwable $exception) {
            $this->mediaService->delete($userId, $images);
            throw $exception;
        }

        $this->mediaService->delete($userId, $replaced);
    }

    public function delete(int $userId, string $uid): void
    {
        $images = DB::transaction(function () use ($userId, $uid): array {
            User::query()
                ->whereKey($userId)
                ->lockForUpdate()
                ->firstOrFail();
            $spaceRaw = $this->getSpace($userId, $uid);

            if ($spaceRaw->collections()->exists()) {
                throw new InvalidArgumentException('Delete all collections in this space before deleting it.');
            }

            if ($spaceRaw->files()->onlyTrashed()->exists()) {
                throw new InvalidArgumentException('Permanently delete the items in this space’s Trash before deleting it.');
            }

            $spaceRaw->delete();

            return $spaceRaw->only(['profile_image_url', 'banner_image_url']);
        }, attempts: 3);

        $this->mediaService->delete($userId, $images);
    }

    public function ensureExtensionAllowed(Space $space, string $filename): void
    {
        $type = config('paragon.space_types')[$space->type] ?? null;
        if (! ($type['allows_uploads'] ?? false)) {
            throw new InvalidArgumentException('This space does not accept files.');
        }

        $allowedExtensions = $space->allowed_extensions;

        if (! array_is_list($allowedExtensions)) {
            throw new RuntimeException('The allowed file extensions are invalid.');
        }

        foreach ($allowedExtensions as $allowedExtension) {
            if (! is_string($allowedExtension)) {
                throw new RuntimeException('The allowed file extensions are invalid.');
            }
        }

        $extension = strtolower(pathinfo($filename, PATHINFO_EXTENSION));

        if (($type['single_family'] || $allowedExtensions !== []) && ! in_array($extension, $allowedExtensions, true)) {
            throw new InvalidArgumentException('The file "'.$filename.'" has an extension that is not allowed in this space.');
        }
    }

    public function seedDefaults(): void
    {
        foreach (User::query()
            ->orderBy('id')
            ->get() as $user) {
            if (! Space::query()
                ->where('user_id', $user->id)
                ->exists()) {
                $this->store($user->id, 'Space', [], (string) Str::uuid());
            }
        }
    }
}
