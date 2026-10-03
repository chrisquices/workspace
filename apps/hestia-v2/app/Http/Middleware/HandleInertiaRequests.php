<?php

namespace App\Http\Middleware;

use App\Helpers\AppHelper;
use App\Services\SettingService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function share(Request $request): array
    {
        Cache::forget('settings.general');
        Cache::forget('settings.xai');

        $isDemo = AppHelper::isDemo();
        $settings = SettingService::getSettingsByGroup('general');
        $user = $request->user();
        $navItems = [
            [
                'uid' => 'personal',
                'name' => 'Personal',
                'url' => null,
                'icon' => 'House',
                'items' => [
                    [
                        'uid' => 'drive',
                        'name' => 'Drive',
                        'url' => route('drive.index'),
                        'icon' => 'HardDrive',
                        'items' => [],
                    ],
                    [
                        'uid' => 'music',
                        'name' => 'Music',
                        'url' => route('music.index'),
                        'icon' => 'Music',
                        'items' => [],
                    ],
                    [
                        'uid' => 'notes',
                        'name' => 'Notes',
                        'url' => route('notes.index'),
                        'icon' => 'Notebook',
                        'items' => [],
                    ],
                    [
                        'uid' => 'keys',
                        'name' => 'Keys',
                        'url' => route('keys.index'),
                        'icon' => 'KeyRound',
                        'items' => [],
                    ],
                    [
                        'uid' => 'bookmarks',
                        'name' => 'Bookmarks',
                        'url' => route('bookmarks.index'),
                        'icon' => 'Bookmark',
                        'items' => [],
                    ],
                    [
                        'uid' => 'contacts',
                        'name' => 'Contacts',
                        'url' => route('contacts.index'),
                        'icon' => 'Users',
                        'items' => [],
                    ],
                    [
                        'uid' => 'index',
                        'name' => 'Index',
                        'url' => route('index.index'),
                        'icon' => 'Grid3x3',
                        'items' => [],
                    ],
                ],
            ],

//            [
//                'uid' => 'development',
//                'name' => 'Development',
//                'url' => null,
//                'icon' => 'Code',
//                'items' => [
//                    [
//                        'uid' => 'tunnel',
//                        'name' => 'Tunnel',
//                        'url' => '#',
//                        'icon' => 'Cable',
//                        'items' => [],
//                    ],
//                    [
//                        'uid' => 'mail',
//                        'name' => 'Mail',
//                        'url' => '#',
//                        'icon' => 'Mail',
//                        'items' => [],
//                    ],
//                    [
//                        'uid' => 'scheduler',
//                        'name' => 'Scheduler',
//                        'url' => '#',
//                        'icon' => 'CalendarClock',
//                        'items' => [],
//                    ],
//                    [
//                        'uid' => 'daemons',
//                        'name' => 'Daemons',
//                        'url' => '#',
//                        'icon' => 'Cpu',
//                        'items' => [],
//                    ],
//                ],
//            ],

//            [
//                'uid' => 'finance',
//                'name' => 'Finance',
//                'url' => null,
//                'icon' => 'Landmark',
//                'items' => [
//                    [
//                        'uid' => 'portfolios',
//                        'name' => 'Portfolios',
//                        'url' => '#',
//                        'icon' => 'ChartPie',
//                        'items' => [],
//                    ],
//                    [
//                        'uid' => 'dividends',
//                        'name' => 'Dividends',
//                        'url' => '#',
//                        'icon' => 'Coins',
//                        'items' => [],
//                    ],
//                    [
//                        'uid' => 'watchlists',
//                        'name' => 'Watchlists',
//                        'url' => '#',
//                        'icon' => 'Eye',
//                        'items' => [],
//                    ],
//                    [
//                        'uid' => 'crypto-wallets',
//                        'name' => 'Crypto Wallets',
//                        'url' => '#',
//                        'icon' => 'Wallet',
//                        'items' => [],
//                    ],
//                    [
//                        'uid' => 'balances',
//                        'name' => 'Balances',
//                        'url' => '#',
//                        'icon' => 'Scale',
//                        'items' => [],
//                    ],
//                    [
//                        'uid' => 'subscriptions',
//                        'name' => 'Subscriptions',
//                        'url' => '#',
//                        'icon' => 'Repeat',
//                        'items' => [],
//                    ],
//                ],
//            ],

            [
                'uid' => 'tools',
                'name' => 'Tools',
                'url' => null,
                'icon' => 'Wrench',
                'items' => [
//                    [
//                        'uid' => 'image-converter',
//                        'name' => 'Image Converter',
//                        'url' => '#',
//                        'icon' => 'Image',
//                        'items' => [],
//                    ],
//                    [
//                        'uid' => 'video-converter',
//                        'name' => 'Video Converter',
//                        'url' => '#',
//                        'icon' => 'Video',
//                        'items' => [],
//                    ],
//                    [
//                        'uid' => 'metadata-manager',
//                        'name' => 'Metadata Manager',
//                        'url' => '#',
//                        'icon' => 'Tags',
//                        'items' => [],
//                    ],
//                    [
//                        'uid' => 'file-encrypter',
//                        'name' => 'File Encrypter',
//                        'url' => '#',
//                        'icon' => 'Lock',
//                        'items' => [],
//                    ],
//                    [
//                        'uid' => 'duplicate-file-finder',
//                        'name' => 'Duplicate File Finder',
//                        'url' => '#',
//                        'icon' => 'CopyCheck',
//                        'items' => [],
//                    ],
                    [
                        'uid' => 'downloads',
                        'name' => 'Downloads',
                        'url' => route('downloads.index'),
                        'icon' => 'Download',
                        'items' => [],
                    ],
                ],
            ],
        ];

        $validMimeTypes = config('hestia.valid_mime_types');

        return [
            ...parent::share($request),
            'isDemo' => $isDemo,
            'settings' => $settings,
            'auth' => [
                'user' => $user,
            ],
            'navItems' => $navItems,
            'activeNavItem' => $this->resolveActiveNavItem($request),
            'validMimeTypes' => $validMimeTypes,
            'flash' => [
                'success' => session('success'),
                'error' => session('error'),
            ],
        ];
    }

    private function resolveActiveNavItem(Request $request): ?string
    {
        $routeName = $request->route()?->getName();

        if (! $routeName) {
            return null;
        }

        // Map route name prefix to nav uid
        $map = [
            'xai' => 'xai',
            'drive' => 'drive',
            'music' => 'music',
            'notes' => 'notes',
            'keys' => 'keys',
            'bookmarks' => 'bookmarks',
            'contacts' => 'contacts',
            'index' => 'index',
            'downloads' => 'downloads',
        ];

        $prefix = explode('.', $routeName)[0];

        return $map[$prefix] ?? null;
    }
}
