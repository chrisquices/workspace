<?php

namespace App\Http\Requests\ZoneShape;

use Illuminate\Foundation\Http\FormRequest;

class UpdateZoneShapeRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user?->can('manage-zones') ?? false;
    }

    /** @return array<string, array<int, string>> */
    public function rules(): array
    {
        $description = ['present', 'nullable', 'string'];

        return [
            'description' => $description,
        ];
    }
}
