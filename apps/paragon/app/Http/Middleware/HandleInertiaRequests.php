<?php

namespace App\Http\Middleware;

use App\Http\Resources\Preference\PreferenceResource;
use App\Http\Resources\Spaces\SpaceResource;
use App\Http\Resources\Spaces\SupportedFileFormatsResource;
use App\Http\Resources\User\UserResource;
use App\Services\PreferenceService;
use App\Services\SpacePageService;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    public function __construct(private readonly PreferenceService $preferenceService, private readonly SpacePageService $spacePageService) {}

    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        $userRaw = $user;
        $user = $userRaw === null ? null : UserResource::make($userRaw)->resolve($request);
        $name = config('app.name');
        $auth = [
            'user' => $user,
        ];

        $fileFormats = SupportedFileFormatsResource::make(resource: config('paragon.supported_file_formats'))->resolve(request: $request);
        $supportedFileFormats = $fileFormats['supportedFileFormats'];
        $fileTypeGroups = $fileFormats['fileTypeGroups'];
        $extensions = array_merge(...array_values($supportedFileFormats));
        $maxSize = config('paragon.uploads.max_size');
        $maxFiles = config('paragon.uploads.max_files');
        $upload = [
            'extensions' => $extensions,
            'maxSize' => $maxSize,
            'maxFiles' => $maxFiles,
        ];
        $config = [
            'spaceTypes' => array_map(static fn (array $type): array => [
                'label' => $type['label'],
                'description' => $type['description'],
                'allowsUploads' => $type['allows_uploads'],
                'singleFamily' => $type['single_family'],
            ], config('paragon.space_types')),
            'upload' => $upload,
            'supportedFileFormats' => $supportedFileFormats,
            'fileTypeGroups' => $fileTypeGroups,
            'filePlaceholderColors' => config('paragon.files.placeholder_colors', []),
        ];

        $preferences = function () use ($userRaw, $request): ?array {
            if ($userRaw === null) {
                return null;
            }

            $preferencesRaw = $this->preferenceService->getPreferences(userId: $userRaw->id);

            return PreferenceResource::make(resource: $preferencesRaw)->resolve(request: $request);
        };

        $spaces = function () use ($userRaw): array {
            if ($userRaw === null) {
                return [];
            }

            $spacesRaw = $this->spacePageService->getSpaces($userRaw->id);

            return SpaceResource::collection($spacesRaw)->resolve();
        };

        return [
            ...parent::share($request),
            'name' => $name,
            'auth' => $auth,
            'config' => $config,
            'preferences' => $preferences,
            'spaces' => $spaces,
        ];
    }
}
