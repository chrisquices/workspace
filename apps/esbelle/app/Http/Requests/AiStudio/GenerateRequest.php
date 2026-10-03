<?php

namespace App\Http\Requests\AiStudio;

class GenerateRequest extends InspectWorkflowRequest
{
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'prompt' => ['required', 'string', 'max:'.config()->integer('services.comfyui.max_prompt_length')],
            'prompt_input' => ['required', 'integer', 'min:0'],
            'images' => ['required', 'array', 'list', 'min:1', 'max:'.config()->integer('services.comfyui.max_images')],
            'images.*' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:'.config()->integer('services.comfyui.max_image_kb')],
            'submission_id' => ['required', 'uuid'],
        ];
    }
}
