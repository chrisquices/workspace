<?php

namespace App\Http\Requests\Generation;

use App\Integrations\PixelforgeApiIntegration;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class EstimateGenerationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, array<mixed>>
     */
    public function rules(): array
    {
        return [
            'prompt' => ['required', 'string', 'max:4000'],
            'size' => ['required', Rule::in(PixelforgeApiIntegration::SIZES)],
            'quality' => ['required', Rule::in(PixelforgeApiIntegration::QUALITIES)],
            'reference_image_count' => ['required', 'integer', 'between:0,4'],
        ];
    }
}
