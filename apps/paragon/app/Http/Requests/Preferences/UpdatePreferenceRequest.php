<?php

namespace App\Http\Requests\Preferences;

use Illuminate\Foundation\Http\FormRequest;

class UpdatePreferenceRequest extends FormRequest
{

    /** @return array<string, mixed> */
    public function databaseValues(): array
    {
        $data = $this->validated();
        $columns = [
            'overworldCamera' => 'overworld_camera',
            'overworldShowLabels' => 'overworld_show_labels',
            'overworldShowGroupLabels' => 'overworld_show_group_labels',
            'overworldShowMeasurements' => 'overworld_show_measurements',
        ];
        $values = [];

        foreach ($columns as $key => $column) {
            if (array_key_exists($key, $data)) {
                $values[$column] = $data[$key];
            }
        }

        return $values;
    }

    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null;
    }

    /** @return array<string, array<int, string>> */
    public function rules(): array
    {
        $overworldCamera = ['sometimes', 'nullable', 'array:x,y,zoom', 'required_array_keys:x,y,zoom'];
        $overworldCameraX = ['required_with:overworldCamera', 'numeric', 'between:-1000000000000000,1000000000000000'];
        $overworldCameraY = ['required_with:overworldCamera', 'numeric', 'between:-1000000000000000,1000000000000000'];
        $overworldCameraZoom = ['required_with:overworldCamera', 'numeric', 'between:0.1,5'];
        $overworldShowLabels = ['sometimes', 'boolean'];
        $overworldShowGroupLabels = ['sometimes', 'boolean'];
        $overworldShowMeasurements = ['sometimes', 'boolean'];

        return [
            'overworldCamera' => $overworldCamera,
            'overworldCamera.x' => $overworldCameraX,
            'overworldCamera.y' => $overworldCameraY,
            'overworldCamera.zoom' => $overworldCameraZoom,
            'overworldShowLabels' => $overworldShowLabels,
            'overworldShowGroupLabels' => $overworldShowGroupLabels,
            'overworldShowMeasurements' => $overworldShowMeasurements,
        ];
    }
}
