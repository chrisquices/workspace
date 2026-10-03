<?php

namespace App\Http\Controllers;

use App\Enums\Module;
use App\Helpers\CategoryHelper;
use App\Http\Requests\Notes\DeleteRequest;
use App\Http\Requests\Notes\StoreRequest;
use App\Http\Requests\Notes\UpdateRequest;
use App\Services\CategoryService;
use App\Services\NotesService;
use Inertia\Inertia;

class NoteController extends Controller
{
    public function index()
    {
        $defaultCategoryUid = CategoryService::getDefaultCategoryUidByModule(Module::Notes);

        return redirect()->route('notes.show', $defaultCategoryUid);
    }

    public function store(StoreRequest $request)
    {
        $validated = $request->validated();

        $result = NotesService::storeNote(
            categoryUid: $validated['categoryUid'],
            title: $validated['title'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function update(UpdateRequest $request)
    {
        $validated = $request->validated();

        $result = NotesService::updateNote(
            noteUid: $validated['noteUid'],
            title: $validated['title'],
            content: $validated['content'] ?? null,
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function delete(DeleteRequest $request)
    {
        $validated = $request->validated();

        $result = NotesService::deleteNote(
            noteUid: $validated['noteUid']
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function show(string $categoryOrNoteUid)
    {
        $isValidCategory = CategoryService::isValidCategoryUid(Module::Notes, $categoryOrNoteUid);
        $isValidNote = NotesService::isValidNoteUid($categoryOrNoteUid);

        if (! $isValidCategory && ! $isValidNote) {
            return redirect()->route('notes.index');
        }

        $categories = CategoryService::getCategories(Module::Notes);
        $selectedCategory = CategoryHelper::selectCategoryFromArray($categories, $categoryOrNoteUid);
        $selectedNote = NotesService::getNote($categoryOrNoteUid);

        return Inertia::render('Notes/Index', [
            'categories' => $categories,
            'selectedCategory' => $selectedCategory,
            'selectedNote' => $selectedNote,
        ]);
    }
}
