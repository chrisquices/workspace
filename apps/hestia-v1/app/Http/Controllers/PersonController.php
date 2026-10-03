<?php

namespace App\Http\Controllers;

use App\Http\Requests\People\DeleteRequest;
use App\Http\Requests\People\MoveRequest;
use App\Http\Requests\People\StoreRequest;
use App\Http\Requests\People\UpdateRequest;
use App\Services\CategoryService;
use App\Services\FileService;
use App\Services\PersonService;
use Inertia\Inertia;

class PersonController extends Controller
{
    public function index()
    {
        $defaultCategory = CategoryService::getDefaultCategoryByModule('people');

        if (empty($defaultCategory)) {
            return redirect()->route('dashboard.index');
        }

        return redirect()->route('people.show', $defaultCategory['uid']);
    }

    public function store(StoreRequest $request)
    {
        $validated = $request->validated();

        $result = PersonService::storePerson(
            categoryUid: $validated['categoryUid'],
            fullName: $validated['fullName'],
            emails: $validated['emails'] ?? null,
            phoneNumbers: $validated['phoneNumbers'] ?? null,
            socials: $validated['socials'] ?? null,
            birthDate: $validated['birthDate'] ?? null,
            origin: $validated['origin'] ?? null,
            notes: $validated['notes'] ?? null,
            photo: $request->file('photo'),
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function update(UpdateRequest $request)
    {
        $validated = $request->validated();

        $result = PersonService::updatePerson(
            uid: $validated['uid'],
            fullName: $validated['fullName'],
            emails: $validated['emails'] ?? null,
            phoneNumbers: $validated['phoneNumbers'] ?? null,
            socials: $validated['socials'] ?? null,
            birthDate: $validated['birthDate'] ?? null,
            origin: $validated['origin'] ?? null,
            notes: $validated['notes'] ?? null,
            photo: $request->file('photo'),
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function move(MoveRequest $request)
    {
        $validated = $request->validated();

        $result = PersonService::movePerson(
            personUid: $validated['personUid'],
            newCategoryUid: $validated['targetCategoryUid'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function delete(DeleteRequest $request)
    {
        $validated = $request->validated();

        $result = PersonService::deletePerson(
            personUid: $validated['personUid'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function show($categoryOrPersonUid)
    {
        $isValidCategory = CategoryService::isValidCategoryUid($categoryOrPersonUid);
        $isValidPerson = PersonService::isValidPersonUid($categoryOrPersonUid);

        if (! $isValidCategory && ! $isValidPerson) {
            return redirect()->route('people.index');
        }

        $sidebarItems = PersonService::getSidebarItems();
        $breadcrumbs = FileService::getBreadcrumbs($sidebarItems, $categoryOrPersonUid);
        $selectedCategory = PersonService::getSelectedCategory($categoryOrPersonUid);
        $selectedPerson = PersonService::getPerson($categoryOrPersonUid);
        $people = PersonService::getPeople($selectedCategory['uid']);

        return Inertia::render('People/Index', [
            'sidebarItems' => $sidebarItems,
            'breadcrumbs' => $breadcrumbs,
            'selectedCategory' => $selectedCategory,
            'selectedPerson' => $selectedPerson,
            'people' => $people,
        ]);
    }
}
