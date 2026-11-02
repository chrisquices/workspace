<?php

namespace App\Http\Controllers;

use App\Http\Resources\Preference\PreferenceResource;
use App\Http\Resources\Zone\ZoneResource;
use App\Services\PreferenceService;
use App\Services\ZoneService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class OverworldController extends Controller
{
    public function __construct(private readonly PreferenceService $preferenceService, private readonly ZoneService $zoneService) {}

    public function index(Request $request): Response
    {
        Gate::authorize(ability: 'view-overworld');

        $user = $request->user();
        $canViewZones = $user->can(abilities: 'view-zones');

        $zonesRaw = $canViewZones ? $this->zoneService->getZones(userId: $user->id) : [];
        $zones = ZoneResource::collection(resource: $zonesRaw)->resolve();

        $zoneUid = $request->query(key: 'zone');

        $selectedZoneRaw = $canViewZones ? $this->zoneService->getZone(userId: $user->id, zoneUid: is_string($zoneUid) ? $zoneUid : null) : null;
        $selectedZone = $selectedZoneRaw === null ? null : ZoneResource::make(resource: $selectedZoneRaw)->resolve();

        $canManageZones = $canViewZones && $user->can(abilities: 'manage-zones');

        $overworldPreferencesRaw = $this->preferenceService->getOverworldPreferences(userId: $user->id);
        $overworldPreferences = PreferenceResource::make(resource: $overworldPreferencesRaw)->resolve();

        return Inertia::render(component: 'Overworld/Index', props: [
            'zones' => $zones,
            'canManageZones' => $canManageZones,
            'selectedZone' => $selectedZone,
            'overworldPreferences' => $overworldPreferences,
        ]);
    }
}
