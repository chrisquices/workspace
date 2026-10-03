<?php

namespace App\Http\Controllers;

use App\Enums\Module;
use App\Http\Requests\Categories\DeleteRequest;
use App\Http\Requests\Categories\ReorderRequest;
use App\Http\Requests\Categories\StoreRequest;
use App\Http\Requests\Categories\UpdateDataRequest;
use App\Http\Requests\Categories\UpdateRequest;
use App\Services\CategoryService;

class CategoryController extends Controller
{
    public function store(StoreRequest $request)
    {
        $validated = $request->validated();

        $result = CategoryService::storeCategory(
            module: Module::from($validated['module']),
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
            categoryUid: $validated['categoryUid'],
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
            categoryUid: $validated['categoryUid'],
            direction: $validated['direction'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function updateData(UpdateDataRequest $request)
    {
        $validated = $request->validated();

        $result = CategoryService::updateData(
            categoryUid: $validated['categoryUid'],
            key: $validated['key'],
            value: $validated['value'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }

    public function delete(DeleteRequest $request)
    {
        $validated = $request->validated();

        $result = CategoryService::deleteCategory(
            categoryUid: $validated['categoryUid'],
        );

        if (! $result['success']) {
            return back()->withErrors(['message' => $result['message']]);
        }

        return back()->with('success', $result['message']);
    }
}
