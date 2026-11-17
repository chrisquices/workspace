<?php

namespace App\Http\Requests\Generation;

use App\Integrations\PixelforgeApiIntegration;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreGenerationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, array<mixed>> */
    public function rules(): array
    {
        return [
            'submission_key' => ['required', 'uuid'],
            'prompt' => ['required', 'string', 'max:4000'],
            'size' => ['required', Rule::in(PixelforgeApiIntegration::SIZES)],
            'quality' => ['required', Rule::in(PixelforgeApiIntegration::QUALITIES)],
            'reference_images' => ['sometimes', 'array', 'list', 'max:'.min(4, (int) config('esbelle.uploads.max_files'))],
            'reference_images.*' => ['required', 'file', 'image', 'mimes:'.implode(',', config('esbelle.supported_file_formats.image')), 'max:'.((int) config('esbelle.uploads.max_size') / 1024)],
        ];
    }
}
