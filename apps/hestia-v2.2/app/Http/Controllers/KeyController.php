<?php

namespace App\Http\Controllers;

use App\Enums\Module;
use App\Helpers\CategoryHelper;
use App\Helpers\KeyHelper;
use App\Http\Requests\Keys\DeleteRequest;
use App\Http\Requests\Keys\StoreRequest;
use App\Http\Requests\Keys\UnlockRequest;
use App\Http\Requests\Keys\UpdateRequest;
use App\Services\CategoryService;
use App\Services\KeyService;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;

class KeyController extends Controller
{
    public function index()
    {
        $defaultCategoryUid = CategoryService::getDefaultCategoryUidByModule(Module::Keys);

        return redirect()->route('keys.show', $defaultCategoryUid);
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

    public function show(string $categoryOrKeyUid)
    {
        $isValidCategory = CategoryService::isValidCategoryUid(Module::Keys, $categoryOrKeyUid);
        $isValidKey = KeyService::isValidKeyUid($categoryOrKeyUid);

        if (! $isValidCategory && ! $isValidKey) {
            return redirect()->route('keys.index');
        }

        $categories = CategoryService::getCategories(Module::Keys);
        $isUnlocked = KeyHelper::isUnlocked();
        if ($isUnlocked) {
            request()->session()->put('keys_unlocked_at', now()->timestamp);

            $keys = KeyService::getKeys($categoryOrKeyUid);
            $selectedKey = KeyService::getKey($categoryOrKeyUid) ?? null;
            $remainingSeconds = KeyHelper::remainingSeconds();
        } else {
            $keys = [];
            $selectedKey = null;
            $remainingSeconds = null;
        }

        $selectedCategory = CategoryHelper::selectCategoryFromArray($categories, $categoryOrKeyUid);

        return Inertia::render('Keys/Index', [
            'categories' => $categories,
            'selectedCategory' => $selectedCategory,
            'selectedKey' => $selectedKey,
            'keys' => $keys,
            'isUnlocked' => $isUnlocked,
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

        $categories = CategoryService::getCategories(Module::Keys);
        $selectedCategory = CategoryHelper::selectCategoryFromArray($categories, $categoryUid);
        $keys = KeyService::getKeys($categoryUid);
        $remainingSeconds = KeyHelper::remainingSeconds();

        return response()->json([
            'categories' => $categories,
            'selectedCategory' => $selectedCategory,
            'keys' => $keys,
            'remainingSeconds' => $remainingSeconds,
        ]);
    }
}
