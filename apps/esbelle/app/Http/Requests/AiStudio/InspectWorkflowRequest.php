<?php

namespace App\Http\Requests\AiStudio;

use Illuminate\Foundation\Http\FormRequest;

class InspectWorkflowRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'workflow' => ['required', 'file', 'extensions:json', 'max:'.config()->integer('services.comfyui.max_workflow_kb')],
        ];
    }
}
