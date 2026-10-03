<?php

namespace App\Http\Controllers;

use App\Enums\Module;
use App\Helpers\CategoryHelper;
use App\Http\Requests\Contacts\DeleteRequest;
use App\Http\Requests\Contacts\MoveRequest;
use App\Http\Requests\Contacts\StoreRequest;
use App\Http\Requests\Contacts\UpdateRequest;
use App\Services\CategoryService;
use App\Services\ContactService;
use Inertia\Inertia;

class ContactController extends Controller
{
    public function index()
    {
        $defaultCategoryUid = CategoryService::getDefaultCategoryUidByModule(Module::Contacts);

        return redirect()->route('contacts.show', $defaultCategoryUid);
    }

    public function store(StoreRequest $request)
    {
        $validated = $request->validated();

        $result = ContactService::storeContact(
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

        $result = ContactService::updateContact(
            contactUid: $validated['contactUid'],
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

        $result = ContactService::moveContact(
            contactUid: $validated['contactUid'],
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

        $result = ContactService::deleteContact(
            contactUid: $validated['contactUid'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function show(string $categoryOrContactUid)
    {
        $isValidCategory = CategoryService::isValidCategoryUid(Module::Contacts, $categoryOrContactUid);
        $isValidContact = ContactService::isValidContactUid($categoryOrContactUid);

        if (! $isValidCategory && ! $isValidContact) {
            return redirect()->route('contacts.index');
        }

        $categories = CategoryService::getCategories(Module::Contacts);
        $selectedCategoryUid = ContactService::getCategoryUidFromContact($categoryOrContactUid);
        $selectedCategory = CategoryHelper::selectCategoryFromArray($categories, $selectedCategoryUid ?? $categoryOrContactUid);
        $selectedContact = ContactService::getContact($categoryOrContactUid);
        $contacts = ContactService::getContacts($selectedCategory['uid']);

        return Inertia::render('Contacts/Index', [
            'categories' => $categories,
            'selectedCategory' => $selectedCategory,
            'selectedContact' => $selectedContact,
            'contacts' => $contacts,
        ]);
    }
}
