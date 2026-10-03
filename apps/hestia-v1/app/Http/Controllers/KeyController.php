<?php

namespace App\Http\Controllers;

use App\Helpers\KeyHelper;
use App\Http\Requests\Keys\DeleteRequest;
use App\Http\Requests\Keys\StoreRequest;
use App\Http\Requests\Keys\UnlockRequest;
use App\Http\Requests\Keys\UpdateRequest;
use App\Services\CategoryService;
use App\Services\FileService;
use App\Services\KeyService;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;

class KeyController extends Controller
{
    public function index()
    {
        $categories = CategoryService::getCategoriesByModule('keys');

        if (empty($categories)) {
            return redirect()->route('dashboard.index');
        }

        $default = collect($categories)->firstWhere('is_default', true) ?? $categories[0];

        return redirect()->route('keys.show', $default['uid']);
    }

    public function store(StoreRequest $request)
    {
        $validated = $request->validated();

        $result = KeyService::storeKey(
            categoryUid: $validated['categoryUid'],
            data: collect($validated)->except('categoryUid')->toArray(),
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function update(UpdateRequest $request)
    {
        $validated = $request->validated();

        $result = KeyService::updateKey(
            keyUid: $validated['keyUid'],
            data: collect($validated)->except('keyUid')->toArray(),
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function delete(DeleteRequest $request)
    {
        $validated = $request->validated();

        $result = KeyService::deleteKey(
            keyUid: $validated['keyUid']
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function show($categoryOrKeyUid)
    {
        $isValidCategory = CategoryService::isValidCategoryUid($categoryOrKeyUid);
        $isValidKey = KeyService::isValidKeyUid($categoryOrKeyUid);

        if (! $isValidCategory && ! $isValidKey) {
            return redirect()->route('keys.index');
        }

        $selectedCategory = KeyService::getSelectedCategory($categoryOrKeyUid);
        $selectedKeyUid = $isValidKey ? $categoryOrKeyUid : null;

        $isUnlocked = KeyHelper::isUnlocked();

        if ($isUnlocked) {
            request()->session()->put('keys_unlocked_at', now()->timestamp);

            $sidebarItems = KeyService::getSidebarItems();
            $keys = KeyService::getKeys($categoryOrKeyUid);
            $remainingSeconds = KeyHelper::remainingSeconds();
        } else {
            $sidebarItems = [];
            $keys = [];
            $remainingSeconds = null;
        }

        return Inertia::render('Keys/Index', [
            'selectedCategory' => $selectedCategory,
            'selectedKeyUid' => $selectedKeyUid,
            'isUnlocked' => $isUnlocked,
            'sidebarItems' => $sidebarItems,
            'keys' => $keys,
            'remainingSeconds' => $remainingSeconds,
        ]);
    }

    public function vaultStatus()
    {
        $unlocked = KeyHelper::isUnlocked();
        $remainingSeconds = $unlocked ? KeyHelper::remainingSeconds() : 0;

        return response()->json([
            'unlocked' => $unlocked,
            'remainingSeconds' => $remainingSeconds,
        ]);
    }

    public function vaultUnlock(UnlockRequest $request)
    {
        $validated = $request->validated();

        if (! Hash::check($validated['password'], Auth::user()->password)) {
            return response()->json(['errors' => ['password' => 'Invalid password']], 422);
        }

        $request->session()->put('keys_unlocked_at', now()->timestamp);

        $categoryUid = $validated['categoryUid'];

        $sidebarItems = KeyService::getSidebarItems();
        $breadcrumbs = FileService::getBreadcrumbs($sidebarItems, $categoryUid);
        $selectedCategory = CategoryService::getCategoryByUid($categoryUid);
        $keys = KeyService::getKeys($categoryUid);
        $remainingSeconds = KeyHelper::remainingSeconds();

        return response()->json([
            'sidebarItems' => $sidebarItems,
            'breadcrumbs' => $breadcrumbs,
            'selectedCategory' => $selectedCategory,
            'keys' => $keys,
            'remainingSeconds' => $remainingSeconds,
        ]);
    }
}
