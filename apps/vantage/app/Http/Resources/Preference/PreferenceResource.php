<?php

namespace App\Http\Resources\Preference;

use App\Models\Preference;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Preference */
class PreferenceResource extends JsonResource
{

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $resource = $this->resource;

        $overworldCamera = $resource?->overworld_camera;
        $overworldShowLabels = $resource->overworld_show_labels ?? true;
        $overworldShowGroupLabels = $resource->overworld_show_group_labels ?? true;
        $overworldShowMeasurements = $resource->overworld_show_measurements ?? true;

        return [
            'overworldCamera' => $overworldCamera,
            'overworldShowLabels' => $overworldShowLabels,
            'overworldShowGroupLabels' => $overworldShowGroupLabels,
            'overworldShowMeasurements' => $overworldShowMeasurements,
        ];
    }
}
