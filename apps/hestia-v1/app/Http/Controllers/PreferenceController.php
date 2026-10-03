<?php

namespace App\Http\Controllers;

use App\Http\Requests\Preferences\UpdateRequest;
use App\Services\PreferenceService;

class PreferenceController extends Controller
{
    public function update(UpdateRequest $request)
    {
        $validated = $request->validated();

        PreferenceService::updatePreference(
            key: $validated['key'],
            value: $validated['value']
        );

        return back()->with('success', 'Preferences updated');
    }
}
