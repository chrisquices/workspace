<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Note;
use Illuminate\Database\Seeder;

class NoteSeeder extends Seeder
{
    public function run(): void
    {
        $general = Category::where('module', 'notes')->where('is_default', true)->firstOrFail();

        $notes = [
            [
                'uid' => 'note-ideas',
                'category_id' => $general->id,
                'title' => 'Project Ideas',
                'content' => "<p># Project Ideas </p><p>- Build a self-hosted bookmark manager </p><p>- Create a CLI tool for managing dotfiles </p><p>- Write a blog post about Laravel Inertia patterns </p><p>- Explore building a desktop app with Tauri</p><p></p>",
            ],
            [
                'uid' => 'note-groceries',
                'category_id' => $general->id,
                'title' => 'Grocery List',
                'content' => "<p>- Oat milk </p><p>- Greek yogurt </p><p>- Spinach </p><p>- Cherry tomatoes </p><p>- Sourdough bread </p><p>- Eggs</p>",
            ],
            [
                'uid' => 'note-reading',
                'category_id' => $general->id,
                'title' => 'Reading List',
                'content' => "<p>## Books </p><p>- The Pragmatic Programmer </p><p>- Andrew Hunt</p><p>- Clean Code </p><p>- Robert Martin </p><p>- Designing Data-Intensive Applications </p><p>- Martin Kleppmann </p><p></p><p>## Articles </p><p>- https://martinfowler.com/articles/microservices.html</p>",
            ],
        ];

        foreach ($notes as $note) {
            Note::create([
                'uid' => $note['uid'],
                'category_id' => $note['category_id'],
                'title' => $note['title'],
                'content' => $note['content'],
            ]);
        }
    }
}
