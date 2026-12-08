<?php

namespace App\Http\Requests\Spaces;

use App\Models\Space;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSpaceRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null && $user->can('create', Space::class);
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        $extensions = array_merge(...array_values(config('paragon.supported_file_formats')));

        $name = ['required', 'string', 'max:255'];
        $allowedExtensions = ['present', 'array', 'list', 'max:200'];
        $allowedExtensionsItemRules = ['required', 'string', 'max:20', 'distinct', 'regex:/\A[a-z0-9]+\z/', Rule::in($extensions)];

        return [
            'name' => $name,
            'allowedExtensions' => $allowedExtensions,
            'allowedExtensions.*' => $allowedExtensionsItemRules,
        ];
    }
}
