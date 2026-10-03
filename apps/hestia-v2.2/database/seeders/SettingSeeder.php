<?php

namespace Database\Seeders;

use App\Models\Setting;
use Illuminate\Database\Seeder;

class SettingSeeder extends Seeder
{
    public function run(): void
    {
        $settings = [
            ['group' => 'general', 'key' => 'show_sidebar', 'value' => 'true', 'type' => 'boolean'],
            ['group' => 'general', 'key' => 'theme', 'value' => 'dark', 'type' => 'string'],
            ['group' => 'music', 'key' => 'default_volume', 'value' => '100', 'type' => 'integer'],
            ['group' => 'music', 'key' => 'default_repeat', 'value' => 'one', 'type' => 'string'],
            ['group' => 'music', 'key' => 'default_shuffle', 'value' => '1', 'type' => 'boolean'],
            ['group' => 'music', 'key' => 'default_speed', 'value' => '1', 'type' => 'float'],
            ['group' => 'music', 'key' => 'last_playing_song_uid', 'value' => null, 'type' => 'string'],
            ['group' => 'index', 'key' => 'banned_keywords', 'value' => '[]', 'type' => 'array'],
            ['group' => 'index', 'key' => 'favorite_keywords', 'value' => '[]', 'type' => 'array'],
            ['group' => 'xai', 'key' => 'api_key', 'value' => null, 'type' => 'string'],
        ];

        foreach ($settings as $setting) {
            Setting::create($setting);
        }
    }
}
