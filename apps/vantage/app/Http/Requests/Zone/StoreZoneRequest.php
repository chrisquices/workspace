<?php

namespace App\Http\Requests\Zone;

use Illuminate\Foundation\Http\FormRequest;

class StoreZoneRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user?->can('manage-zones') ?? false;
    }

    /** @return array<string, array<int, string>> */
    public function rules(): array
    {
        $uid = ['required', 'uuid'];
        $name = ['required', 'string', 'max:255'];
        $document = ['required', 'array'];
        $rule3 = ['required', 'integer', 'in:1'];
        $rule4 = ['required', 'string', 'max:256'];
        $rule5 = ['present', 'array', 'max:10000'];
        $rule6 = ['array'];
        $settings = ['required', 'array'];
        $rule8 = ['required', 'numeric', 'min:0.01', 'max:10000'];
        $rule9 = ['required', 'array'];
        $rule10 = ['required', 'in:metric,imperial'];
        $rule11 = ['required', 'string', 'max:10'];
        $rule12 = ['required', 'numeric', 'min:0.000001'];
        $rule13 = ['required', 'string', 'max:20'];
        $rule14 = ['required', 'boolean'];

        return [
            'uid' => $uid,
            'name' => $name,
            'document' => $document,
            'document.version' => $rule3,
            'document.background' => $rule4,
            'document.shapes' => $rule5,
            'document.shapes.*' => $rule6,
            'settings' => $settings,
            'settings.gridSize' => $rule8,
            'settings.camera' => ['sometimes', 'array'],
            'settings.camera.x' => ['required_with:settings.camera', 'numeric', 'between:-1000000000000000,1000000000000000'],
            'settings.camera.y' => ['required_with:settings.camera', 'numeric', 'between:-1000000000000000,1000000000000000'],
            'settings.camera.zoom' => ['required_with:settings.camera', 'numeric', 'between:0.1,5'],
            'settings.measurement' => $rule9,
            'settings.measurement.system' => $rule10,
            'settings.measurement.baseUnit' => $rule11,
            'settings.measurement.unitsPerGridSpace' => $rule12,
            'settings.measurement.display' => $rule13,
            'settings.measurement.labels' => $rule14,
        ];
    }
}
