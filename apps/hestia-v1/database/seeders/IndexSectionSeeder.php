<?php

namespace Database\Seeders;

use App\Models\IndexSection;
use Illuminate\Database\Seeder;

class IndexSectionSeeder extends Seeder
{
    public function run(): void
    {
        $indexSections = [
            [
                'uid' => 'explore',
                'name' => 'Explore',
                'urls' => [],
            ],
            [
                'uid' => 'laravel-jobs',
                'name' => 'Laravel Jobs',
                'urls' => [],
            ],
            [
                'uid' => 'anime',
                'name' => 'Anime',
                'urls' => [],
            ],
            [
                'uid' => 'youtube',
                'name' => 'Youtube',
                'urls' => [
                    'The Yard|UCGbg3DjQdcqWwqOLHpYHXIg', // The Yard
//                    'Lemonade Stand|UCwVevVbti5Uuxj6Mkl5NHRA', // Lemonade Stand
//                    'The PrimeTime|UCUyeluBRhGPCW4rPe_UvBZQ', // The PrimeTime
//                    'ClearValue Tax|UCigUBIf-zt_DA6xyOQtq2WA', // ClearValue Tax
//                    'How Money Works|UCkCGANrihzExmu9QiqZpPlQ', // How Money Works
//                    'Cara Nicole|UCm5iBOcQ0GET_2FqFI61QDA', // Cara Nicole
//                    'Atrioc|UCgv4dPk_qZNAbUW9WkuLPSA', // Atrioc
//                    'Laravel Daily|UCTuplgOBi6tJIlesIboymGA', // Laravel Daily
//                    'Fireship|UCkCGANrihzExmu9QiqZpPlQ', // Fireship
                ],
            ],
            [
                'uid' => 'twitch',
                'name' => 'Twitch',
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
            [
                'uid' => 'tiktok',
                'name' => 'Tiktok',
                'urls' => [
                    'https://www.tiktok.com/@grahamstephan',
                    'https://www.tiktok.com/@humphreytalks',
                    'https://www.tiktok.com/@fireship_dev',
                    'https://www.tiktok.com/@markrober',
                    'https://www.tiktok.com/@veritasium',
                ],
            ],
            [
                'uid' => 'instagram',
                'name' => 'Instagram',
                'urls' => [
                    'https://www.instagram.com/ludwigahgren',
                    'https://www.instagram.com/gpstephan',
                    'https://www.instagram.com/mkbhd',
                ],
            ],
            [
                'uid' => 'cosplay',
                'name' => 'Cosplay',
                'urls' => [],
            ],
            [
                'uid' => 'booru',
                'name' => 'Booru',
                'urls' => [],
            ],
        ];

        foreach ($indexSections as $indexSection) {
            IndexSection::create([
                'uid' => $indexSection['uid'],
                'name' => $indexSection['name'],
                'urls' => $indexSection['urls'],
            ]);
        }
    }
}
