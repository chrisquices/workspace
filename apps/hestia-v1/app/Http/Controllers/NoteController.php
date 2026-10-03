<?php

namespace App\Http\Controllers;

use App\Http\Requests\Notes\DeleteRequest;
use App\Http\Requests\Notes\StoreRequest;
use App\Http\Requests\Notes\UpdateRequest;
use App\Services\CategoryService;
use App\Services\FileService;
use App\Services\NotesService;
use Inertia\Inertia;

class NoteController extends Controller
{
    public function index()
    {
        $defaultCategory = CategoryService::getDefaultCategoryByModule('notes');

        if (empty($defaultCategory)) {
            return redirect()->route('dashboard.index');
        }

        return redirect()->route('notes.show', $defaultCategory['uid']);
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
        $isValidCategory = CategoryService::isValidCategoryUid($categoryOrNoteUid);
        $isValidNote = NotesService::isValidNoteUid($categoryOrNoteUid);

        if (! $isValidCategory && ! $isValidNote) {
            return redirect()->route('notes.index');
        }

        $sidebarItems = NotesService::getSidebarItems();
        $breadcrumbs = FileService::getBreadcrumbs($sidebarItems, $categoryOrNoteUid);
        $selectedCategory = NotesService::getSelectedCategory($categoryOrNoteUid);
        $selectedNote = NotesService::getNote($categoryOrNoteUid);

        return Inertia::render('Notes/Index', [
            'sidebarItems' => $sidebarItems,
            'breadcrumbs' => $breadcrumbs,
            'selectedCategory' => $selectedCategory,
            'selectedNote' => $selectedNote,
        ]);
    }
}
