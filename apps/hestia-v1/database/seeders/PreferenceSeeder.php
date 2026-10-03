<?php

namespace Database\Seeders;

use App\Models\Preference;
use Illuminate\Database\Seeder;

class PreferenceSeeder extends Seeder
{
    public function run(): void
    {
        $preferences = [
            [
                'user_id' => 1,
                'theme' => 'dark',
                'music_default_volume' => 100,
                'music_default_repeat' => 'one',
                'music_default_shuffle' => true,
                'music_default_speed' => 1,
                'music_last_playing_song_uid' => null,
            ],
        ];

        foreach ($preferences as $preference) {
            Preference::create([
                'user_id' => $preference['user_id'],
                'theme' => $preference['theme'],
                'music_default_volume' => $preference['music_default_volume'],
                'music_default_repeat' => $preference['music_default_repeat'],
                'music_default_shuffle' => $preference['music_default_shuffle'],
                'music_default_speed' => $preference['music_default_speed'],
                'music_last_playing_song_uid' => $preference['music_last_playing_song_uid'],
                'index_banned_keywords' => [],
                'index_favorite_keywords' => [],
            ]);
        }
    }
}
