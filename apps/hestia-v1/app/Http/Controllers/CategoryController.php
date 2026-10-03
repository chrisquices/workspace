<?php

namespace App\Http\Controllers;

use App\Http\Requests\Categories\DeleteRequest;
use App\Http\Requests\Categories\ReorderRequest;
use App\Http\Requests\Categories\StoreRequest;
use App\Http\Requests\Categories\UpdateRequest;
use App\Http\Requests\Categories\UpdateViewRequest;
use App\Services\CategoryService;

class CategoryController extends Controller
{
    public function store(StoreRequest $request)
    {
        $validated = $request->validated();

        $result = CategoryService::storeCategory(
            module: $validated['module'],
            name: $validated['name'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function update(UpdateRequest $request)
    {
        $validated = $request->validated();

        $result = CategoryService::updateCategory(
            uid: $validated['categoryUid'],
            name: $validated['name'],
            order: $validated['order'] ?? null,
            isDefault: $validated['isDefault'] ?? null,
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function reorder(ReorderRequest $request)
    {
        $validated = $request->validated();

        $result = CategoryService::reorderCategory(
            uid: $validated['categoryUid'],
            direction: $validated['direction'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function updateView(UpdateViewRequest $request)
    {
        $validated = $request->validated();

        $result = CategoryService::updateCategoryView(
            uid: $validated['categoryUid'],
            view: $validated['view'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function delete(DeleteRequest $request)
    {
        $validated = $request->validated();

        $result = CategoryService::deleteCategory(uid: $validated['categoryUid']);

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }
}
