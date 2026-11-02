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
    public function index(Request $request, ZoneService $zoneService, PreferenceService $preferenceService): Response
    {
        Gate::authorize(ability: 'view-overworld');

        $user = $request->user();
        $canViewZones = $user->can(abilities: 'view-zones');
        $zonesRaw = $canViewZones ? $zoneService->getZones(userId: $user->id) : [];
        $zoneUid = $request->query(key: 'zone');
        $selectedZoneRaw = $canViewZones ? $zoneService->getZone(userId: $user->id, zoneUid: is_string($zoneUid) ? $zoneUid : null) : null;
        $canManageZones = $canViewZones && $user->can(abilities: 'manage-zones');
        $overworldPreferencesRaw = $preferenceService->getOverworldPreferences(userId: $user->id);
        $zones = ZoneResource::collection(resource: $zonesRaw)->resolve();
        $selectedZone = $selectedZoneRaw === null ? null : ZoneResource::make(resource: $selectedZoneRaw)->resolve();
        $overworldPreferences = PreferenceResource::make(resource: $overworldPreferencesRaw)->resolve();

        return Inertia::render(component: 'Overworld/Index', props: [
            'zones' => $zones,
            'canManageZones' => $canManageZones,
            'selectedZone' => $selectedZone,
            'overworldPreferences' => $overworldPreferences,
        ]);
    }
}
