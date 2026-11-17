<?php

namespace App\Http\Requests\Generation;

use App\Integrations\PixelforgeApiIntegration;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreGenerationRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null;
    }

    /** @return array<string, array<mixed>> */
    public function rules(): array
    {
        $submissionKey = ['required', 'uuid'];
        $prompt = ['required', 'string', 'max:4000'];
        $size = ['required', Rule::in(PixelforgeApiIntegration::SIZES)];
        $quality = ['required', Rule::in(PixelforgeApiIntegration::QUALITIES)];
        $referenceImages = ['sometimes', 'array', 'list', 'max:'.min(4, (int) config('esbelle.uploads.max_files'))];
        $referenceImage = ['required', 'file', 'image', 'mimes:'.implode(',', config('esbelle.supported_file_formats.image')), 'max:'.((int) config('esbelle.uploads.max_size') / 1024)];

        return [
            'submission_key' => $submissionKey,
            'prompt' => $prompt,
            'size' => $size,
            'quality' => $quality,
            'reference_images' => $referenceImages,
            'reference_images.*' => $referenceImage,
        ];
    }
}
