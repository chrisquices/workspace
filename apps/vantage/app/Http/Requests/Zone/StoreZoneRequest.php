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
        $documentVersion = ['required', 'integer', 'in:1'];
        $documentBackground = ['required', 'string', 'max:256'];
        $documentShapes = ['present', 'array', 'max:10000'];
        $documentShapesItem = ['array'];
        $settings = ['required', 'array'];
        $settingsGridSize = ['required', 'numeric', 'min:0.01', 'max:10000'];
        $settingsLabelsEnabled = ['sometimes', 'boolean'];
        $settingsGroupLabelsEnabled = ['sometimes', 'boolean'];
        $settingsMeasurement = ['required', 'array'];
        $settingsMeasurementSystem = ['required', 'in:metric,imperial'];
        $settingsMeasurementBaseUnit = ['required', 'string', 'max:10'];
        $settingsMeasurementUnitsPerGridSpace = ['required', 'numeric', 'min:0.000001'];
        $settingsMeasurementDisplay = ['required', 'string', 'max:20'];
        $settingsMeasurementLabels = ['sometimes', 'boolean'];
        $documentGroups = ['sometimes', 'array', 'list', 'max:10000'];
        $documentGroupsItem = ['required', 'array:id,label,shapeIds'];
        $documentGroupsId = ['required', 'string', 'max:256', 'distinct:strict'];
        $documentGroupsLabel = ['required', 'string', 'max:100000'];
        $documentGroupsShapeIds = ['present', 'array', 'list', 'max:10000'];
        $documentGroupsShapeIdsItem = ['required', 'string', 'max:256', 'distinct:strict'];
        $settingsCamera = ['sometimes', 'array'];
        $settingsCameraX = ['required_with:settings.camera', 'numeric', 'between:-1000000000000000,1000000000000000'];
        $settingsCameraY = ['required_with:settings.camera', 'numeric', 'between:-1000000000000000,1000000000000000'];
        $settingsCameraZoom = ['required_with:settings.camera', 'numeric', 'between:0.1,5'];

        return [
            'uid' => $uid,
            'name' => $name,
            'document' => $document,
            'document.version' => $documentVersion,
            'document.background' => $documentBackground,
            'document.shapes' => $documentShapes,
            'document.shapes.*' => $documentShapesItem,
            'document.groups' => $documentGroups,
            'document.groups.*' => $documentGroupsItem,
            'document.groups.*.id' => $documentGroupsId,
            'document.groups.*.label' => $documentGroupsLabel,
            'document.groups.*.shapeIds' => $documentGroupsShapeIds,
            'document.groups.*.shapeIds.*' => $documentGroupsShapeIdsItem,
            'settings' => $settings,
            'settings.gridSize' => $settingsGridSize,
            'settings.labelsEnabled' => $settingsLabelsEnabled,
            'settings.groupLabelsEnabled' => $settingsGroupLabelsEnabled,
            'settings.camera' => $settingsCamera,
            'settings.camera.x' => $settingsCameraX,
            'settings.camera.y' => $settingsCameraY,
            'settings.camera.zoom' => $settingsCameraZoom,
            'settings.measurement' => $settingsMeasurement,
            'settings.measurement.system' => $settingsMeasurementSystem,
            'settings.measurement.baseUnit' => $settingsMeasurementBaseUnit,
            'settings.measurement.unitsPerGridSpace' => $settingsMeasurementUnitsPerGridSpace,
            'settings.measurement.display' => $settingsMeasurementDisplay,
            'settings.measurement.labels' => $settingsMeasurementLabels,
        ];
    }
}
