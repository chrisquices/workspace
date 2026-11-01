<?php

namespace App\Http\Requests\Preference;

use Illuminate\Foundation\Http\FormRequest;

class UpdatePreferenceRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null;
    }

    /** @return array<string, array<int, string>> */
    public function rules(): array
    {
        $overworldCamera = ['sometimes', 'nullable', 'array:x,y,zoom', 'required_array_keys:x,y,zoom'];
        $overworldCameraX = ['required_with:overworld_camera', 'numeric', 'between:-1000000000000000,1000000000000000'];
        $overworldCameraY = ['required_with:overworld_camera', 'numeric', 'between:-1000000000000000,1000000000000000'];
        $overworldCameraZoom = ['required_with:overworld_camera', 'numeric', 'between:0.1,5'];
        $overworldShowLabels = ['sometimes', 'boolean'];
        $overworldShowGroupLabels = ['sometimes', 'boolean'];
        $overworldShowMeasurements = ['sometimes', 'boolean'];

        return [
            'overworld_camera' => $overworldCamera,
            'overworld_camera.x' => $overworldCameraX,
            'overworld_camera.y' => $overworldCameraY,
            'overworld_camera.zoom' => $overworldCameraZoom,
            'overworld_show_labels' => $overworldShowLabels,
            'overworld_show_group_labels' => $overworldShowGroupLabels,
            'overworld_show_measurements' => $overworldShowMeasurements,
        ];
    }
}
