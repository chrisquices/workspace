<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class CategorySeeder extends Seeder
{
    public function run(): void
    {
        $categories = [

            // Drive
            [
                'uid' => Str::uuid()->toString(), 'name' => 'Documents',
                'slug' => 'documents',
                'module' => 'drive',
                'icon' => 'File',
                'order' => 1,
                'data' => null,
                'isDefault' => true,
            ],
            [
                'uid' => Str::uuid()->toString(), 'name' => 'Photos',
                'slug' => 'photos',
                'module' => 'drive',
                'icon' => 'Images',
                'order' => 2,
                'data' => null,
                'isDefault' => false,
            ],
            [
                'uid' => Str::uuid()->toString(),
                'name' => 'Videos',
                'slug' => 'videos',
                'module' => 'drive',
                'icon' => 'Clapperboard',
                'order' => 3,
                'data' => null,
                'isDefault' => false,
            ],
            [
                'uid' => Str::uuid()->toString(),
                'name' => 'Private',
                'slug' => 'private',
                'module' => 'drive',
                'icon' => 'Sparkles',
                'order' => 4,
                'data' => null,
                'isDefault' => false,
            ],

            // Music
            [
                'uid' => Str::uuid()->toString(),
                'name' => 'All Songs',
                'slug' => 'all-songs',
                'module' => 'music',
                'icon' => 'Music',
                'order' => 1,
                'data' => null,
                'isDefault' => true,
            ],
            [
                'uid' => Str::uuid()->toString(),
                'name' => 'Favorites',
                'slug' => 'favorites',
                'module' => 'music',
                'icon' => 'Star',
                'order' => 2,
                'data' => null,
                'isDefault' => false,
            ],

            // Notes
            [
                'uid' => Str::uuid()->toString(),
                'name' => 'General',
                'slug' => 'general',
                'module' => 'notes',
                'icon' => 'Notebook',
                'order' => 1,
                'data' => null,
                'isDefault' => true,
            ],

            // Keys
            [
                'uid' => Str::uuid()->toString(),
                'name' => 'Passwords',
                'slug' => 'passwords',
                'module' => 'keys',
                'icon' => 'KeyRound',
                'order' => 1,
                'data' => null,
                'isDefault' => true,
            ],

            // Bookmarks
            [
                'uid' => Str::uuid()->toString(),
                'name' => 'To Watch',
                'slug' => 'to-watch',
                'module' => 'bookmarks',
                'icon' => 'Bookmark',
                'order' => 1,
                'data' => null,
                'isDefault' => true,
            ],
            [
                'uid' => Str::uuid()->toString(),
                'name' => 'To Rewatch',
                'slug' => 'to-rewatch',
                'module' => 'bookmarks',
                'icon' => 'Bookmark',
                'order' => 2,
                'data' => null,
                'isDefault' => false,
            ],
            [
                'uid' => Str::uuid()->toString(),
                'name' => 'Keep Tabs',
                'slug' => 'keep-tabs',
                'module' => 'bookmarks',
                'icon' => 'Bookmark',
                'order' => 3,
                'data' => null,
                'isDefault' => false,
            ],
            [
                'uid' => Str::uuid()->toString(),
                'name' => 'To Do',
                'slug' => 'to-do',
                'module' => 'bookmarks',
                'icon' => 'BookmarkCheck',
                'order' => 4,
                'data' => null,
                'isDefault' => false,
            ],
            [
                'uid' => Str::uuid()->toString(),
                'name' => 'Others',
                'slug' => 'others',
                'module' => 'bookmarks',
                'icon' => 'BookmarkMinus',
                'order' => 5,
                'data' => null,
                'isDefault' => false,
            ],

            // Contacts
            [
                'uid' => Str::uuid()->toString(),
                'name' => 'Personal',
                'slug' => 'personal',
                'module' => 'contacts',
                'icon' => 'Users',
                'order' => 1,
                'data' => null,
                'isDefault' => true,
            ],

            // Index
            [
                'uid' => 'youtube',
                'name' => 'YouTube',
                'slug' => 'youtube',
                'module' => 'index',
                'icon' => 'Play',
                'order' => 1,
                'data' => [
                    'urls' => [
                        'The PrimeTime|UCUyeluBRhGPCW4rPe_UvBZQ', // The PrimeTime
                        'ClearValue Tax|UCigUBIf-zt_DA6xyOQtq2WA', // ClearValue Tax
                        'How Money Works|UCkCGANrihzExmu9QiqZpPlQ', // How Money Works
                        'Fireship|UCkCGANrihzExmu9QiqZpPlQ', // Fireship
                    ],
                ],
                'isDefault' => true,
            ],
            [
                'uid' => 'twitch',
                'name' => 'Twitch',
                'slug' => 'twitch',
                'module' => 'index',
                'icon' => 'Play',
                'order' => 2,
                'data' => [
                    'urls' => [
                        'https://twitch.tv/asmongold',
                        'https://twitch.tv/atrioc',
                        'https://twitch.tv/callofduty',
                        'https://twitch.tv/cdawg',
                        'https://twitch.tv/disguisedtoast',
                        'https://twitch.tv/esl_csgo',
                        'https://twitch.tv/esl_dota2',
                        'https://twitch.tv/faceit',
                        'https://twitch.tv/foolish',
                        'https://twitch.tv/fraiki',
                        'https://twitch.tv/fuslie',
                        'https://twitch.tv/jschlatt',
                        'https://twitch.tv/kai_cenat',
                        'https://twitch.tv/kkatamina',
                        'https://twitch.tv/limealicious',
                        'https://twitch.tv/lol_esports',
                        'https://twitch.tv/ludwig',
                        'https://twitch.tv/masayoshi',
                        'https://twitch.tv/moistcr1tikal',
                        'https://twitch.tv/nintendo',
                        'https://twitch.tv/ninja',
                        'https://twitch.tv/northernlion',
                        'https://twitch.tv/onigiri',
                        'https://twitch.tv/overwatchleague',
                        'https://twitch.tv/pgl',
                        'https://twitch.tv/playstation',
                        'https://twitch.tv/qtcinderella',
                        'https://twitch.tv/rainbow6',
                        'https://twitch.tv/riotgames',
                        'https://twitch.tv/shroud',
                        'https://twitch.tv/summit1g',
                        'https://twitch.tv/sykkuno',
                        'https://twitch.tv/tarik',
                        'https://twitch.tv/valkyrae',
                        'https://twitch.tv/xchocobars',
                        'https://twitch.tv/xbox',
                        'https://twitch.tv/xqc',
                    ],
                ],
                'isDefault' => false,
            ],
            [
                'uid' => 'tiktok',
                'name' => 'TikTok',
                'slug' => 'tiktok',
                'module' => 'index',
                'icon' => 'Play',
                'order' => 3,
                'data' => [
                    'urls' => [
                        'https://www.tiktok.com/@humphreytalks',
                        'https://www.tiktok.com/@markrober',
                    ],
                ],
                'isDefault' => false,
            ],
            [
                'uid' => 'instagram',
                'name' => 'Instagram',
                'slug' => 'instagram',
                'module' => 'index',
                'icon' => 'Play',
                'order' => 4,
                'data' => [
                    'urls' => [
                        'https://www.instagram.com/ludwigahgren',
                        'https://www.instagram.com/gpstephan',
                        'https://www.instagram.com/mkbhd',
                    ],
                ],
                'isDefault' => false,
            ],
            [
                'uid' => 'ehentai',
                'name' => 'E-Hentai',
                'slug' => 'ehentai',
                'module' => 'index',
                'icon' => 'Images',
                'order' => 5,
                'data' => null,
                'isDefault' => false,
            ],
            [
                'uid' => 'ososedki',
                'name' => 'Ososedki',
                'slug' => 'ososedki',
                'module' => 'index',
                'icon' => 'Images',
                'order' => 6,
                'data' => null,
                'isDefault' => false,
            ],
            [
                'uid' => 'cosbooru',
                'name' => 'Cosbooru',
                'slug' => 'cosbooru',
                'module' => 'index',
                'icon' => 'Images',
                'order' => 7,
                'data' => null,
                'isDefault' => false,
            ],
            [
                'uid' => 'gelbooru',
                'name' => 'Gelbooru',
                'slug' => 'gelbooru',
                'module' => 'index',
                'icon' => 'Images',
                'order' => 8,
                'data' => null,
                'isDefault' => false,
            ],

            // Downloads
            [
                'uid' => 'general',
                'name' => 'General',
                'slug' => 'general',
                'module' => 'downloads',
                'icon' => 'Download',
                'order' => 1,
                'data' => null,
                'isDefault' => true,
            ],
            [
                'uid' => 'torrents',
                'name' => 'Torrents',
                'slug' => 'torrents',
                'module' => 'downloads',
                'icon' => 'Magnet',
                'order' => 2,
                'data' => null,
                'isDefault' => false,
            ],
            [
                'uid' => 'real-debrid',
                'name' => 'Real-Debrid',
                'slug' => 'real-debrid',
                'module' => 'downloads',
                'icon' => 'Zap',
                'order' => 3,
                'data' => null,
                'isDefault' => false,
            ],

            // XAi
            [
                'uid' => Str::uuid()->toString(),
                'name' => 'Default',
                'slug' => 'default',
                'module' => 'xai',
                'icon' => 'Image',
                'order' => 1,
                'data' => null,
                'isDefault' => true,
            ],
        ];

        foreach ($categories as $category) {
            Category::create([
                'uid' => $category['uid'],
                'name' => $category['name'],
                'slug' => $category['slug'],
                'module' => $category['module'],
                'icon' => $category['icon'],
                'order' => $category['order'],
                'data' => $category['data'],
                'is_default' => $category['isDefault'],
            ]);
        }
    }
}
