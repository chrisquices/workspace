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
        $overworldCamera = $this->resource?->overworld_camera;
        $overworldShowLabels = $this->resource->overworld_show_labels ?? true;
        $overworldShowGroupLabels = $this->resource->overworld_show_group_labels ?? true;
        $overworldShowMeasurements = $this->resource->overworld_show_measurements ?? true;

        return [
            'overworldCamera' => $overworldCamera,
            'overworldShowLabels' => $overworldShowLabels,
            'overworldShowGroupLabels' => $overworldShowGroupLabels,
            'overworldShowMeasurements' => $overworldShowMeasurements,
        ];
    }
}
