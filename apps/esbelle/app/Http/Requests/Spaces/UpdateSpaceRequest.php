<?php

namespace App\Http\Requests\Spaces;

use App\Services\SpaceService;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSpaceRequest extends FormRequest
{
    public function authorize(SpaceService $spaceService): bool
    {
        $user = $this->user();

        return $user !== null && $user->can('update', $spaceService->getSpace($user->id, (string) $this->route('uid')));
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        $extensions = array_merge(...array_values(config('esbelle.supported_file_formats')));

        return [
            'name' => ['required', 'string', 'max:255'],
            'allowed_extensions' => ['present', 'array', 'list', 'max:200'],
            'allowed_extensions.*' => ['required', 'string', 'max:20', 'distinct', 'regex:/\A[a-z0-9]+\z/', Rule::in($extensions)],
        ];
    }
}
