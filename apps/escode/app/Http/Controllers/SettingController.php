<?php

namespace App\Http\Controllers;

use App\Http\Requests\Setting\UpdateEditorSettingRequest;
use App\Http\Resources\SettingResource;
use App\Services\SettingService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class SettingController extends Controller
{
    public function __construct(private readonly SettingService $settingService) {}

    public function index(): Response
    {
        $settingsRaw = $this->settingService->getSettings();
        $settings = SettingResource::make(resource: $settingsRaw)->resolve();

        return Inertia::render(component: 'settings/Index', props: [
            'settings' => $settings,
        ]);
    }

    public function updateEditor(UpdateEditorSettingRequest $request): RedirectResponse
    {
        $this->settingService->update(data: $request->validated());

        return to_route('settings.index');
    }
}
