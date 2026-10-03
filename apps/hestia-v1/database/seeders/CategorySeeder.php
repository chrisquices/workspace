<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    public function run(): void
    {
        $categories = [

            // Drive
            [
                'uid' => 'V7kR2mNpXqL9wYtD4sBcJh6f',
                'name' => 'Documents',
                'slug' => 'documents',
                'module' => 'drive',
                'order' => 1,
                'data' => null,
                'isDefault' => true,
            ],
            [
                'uid' => 'Kv7mXpN3qRtL9wYjBzCd5sGh',
                'name' => 'Photos',
                'slug' => 'photos',
                'module' => 'drive',
                'order' => 2,
                'data' => null,
                'isDefault' => true,
            ],
            [
                'uid' => 'Fn8kPwQ2mXvL6jRtYsHd4bNcZ',
                'name' => 'Videos',
                'slug' => 'videos',
                'module' => 'drive',
                'order' => 3,
                'data' => null,
                'isDefault' => true,
            ],
            [
                'uid' => 'Gf3wZ0uA7nXtQrD5sCmKpB1j',
                'name' => 'Private',
                'slug' => 'private',
                'module' => 'drive',
                'order' => 4,
                'data' => null,
                'isDefault' => false,
            ],

            // Music
            [
                'uid' => 'Lc8tF1nKpM4eRvW6xQbJyA9h',
                'name' => 'All Songs',
                'slug' => 'all-songs',
                'module' => 'music',
                'order' => 1,
                'data' => null,
                'isDefault' => true,
            ],
            [
                'uid' => 'Wm2dB5sY9fXkTzP3uNqGcL7r',
                'name' => 'Favorites',
                'slug' => 'favorites',
                'module' => 'music',
                'order' => 2,
                'data' => null,
                'isDefault' => false,
            ],

            // Notes
            [
                'uid' => 'Sq7eT4rZ2kNpBwY9mXvHcD5f',
                'name' => 'Default',
                'slug' => 'default',
                'module' => 'notes',
                'order' => 1,
                'data' => null,
                'isDefault' => true,
            ],

            // Keys
            [
                'uid' => 'Mv9wD2hP5kNtCzL7xQrBfE3a',
                'name' => 'Default',
                'slug' => 'default',
                'module' => 'keys',
                'order' => 1,
                'data' => null,
                'isDefault' => true,
            ],

            // Bookmarks
            [
                'uid' => 'Pb3fY7wZ0kMnXtQ5uNrCsL9e',
                'name' => 'To Watch',
                'slug' => 'to-watch',
                'module' => 'bookmarks',
                'order' => 1,
                'data' => null,
                'isDefault' => true,
            ],
            [
                'uid' => 'Kh5tE9nL2wMpRzD7sYqXbG4c',
                'name' => 'Keep Tabs',
                'slug' => 'keep-tabs',
                'module' => 'bookmarks',
                'order' => 2,
                'data' => null,
                'isDefault' => false,
            ],
            [
                'uid' => 'Jy2vQ6bN8kTwCmP1xFrHsA3e',
                'name' => 'To Read',
                'slug' => 'to-read',
                'module' => 'bookmarks',
                'order' => 3,
                'data' => null,
                'isDefault' => false,
            ],
            [
                'uid' => 'Wr7cG0sD4nMtYxK9pBqJvL5f',
                'name' => 'Others',
                'slug' => 'others',
                'module' => 'bookmarks',
                'order' => 4,
                'data' => null,
                'isDefault' => false,
            ],

            // People
            [
                'uid' => 'Tz1mB8wP3kNrQyL6xCsDfA4h',
                'name' => 'Default',
                'slug' => 'default',
                'module' => 'people',
                'order' => 1,
                'data' => null,
                'isDefault' => true,
            ],
        ];

        foreach ($categories as $category) {
            Category::insert([
                'uid' => $category['uid'],
                'name' => $category['name'],
                'slug' => $category['slug'],
                'module' => $category['module'],
                'order' => $category['order'],
                'data' => $category['data'],
                'is_default' => $category['isDefault'],
            ]);
        }
    }
}
