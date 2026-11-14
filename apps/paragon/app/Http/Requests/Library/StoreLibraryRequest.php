<?php

namespace App\Http\Requests\Library;

use App\Models\Library;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreLibraryRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null && $user->can('create', Library::class);
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        $extensions = array_merge(...array_values(config('paragon.supported_file_formats')));

        return [
            'name' => ['required', 'string', 'max:255'],
            'allowed_extensions' => ['present', 'array', 'list', 'max:200'],
            'allowed_extensions.*' => ['required', 'string', 'max:20', 'distinct', 'regex:/\A[a-z0-9]+\z/', Rule::in($extensions)],
        ];
    }
}
