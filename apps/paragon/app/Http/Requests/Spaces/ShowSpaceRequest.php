<?php

namespace App\Http\Requests\Spaces;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;

class ShowSpaceRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null;
    }

    /** @return array<string, mixed> */
    public function validationData(): array
    {
        return array_replace($this->all(), [
            'uid' => $this->route('uid'),
        ]);
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $uid = ['required', 'string', 'regex:/\A(?:sp|co|fo)-[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}\z/'];

        if ($this->routeIs('spaces.trash')) {
            $uid[] = 'starts_with:sp-';
        }

        $search = ['nullable', 'string', 'max:255'];
        $sortBy = ['sometimes', 'required', 'string', 'in:name,type,size,created_at'];
        $sortDirection = ['sometimes', 'required', 'string', 'in:asc,desc'];

        $types = ['sometimes', 'array', 'list'];
        $typesItemRules = ['required', 'string', 'distinct', 'regex:/\A(?:folder|extension:[a-z0-9]+)\z/'];

        return [
            'uid' => $uid,
            'search' => $search,
            'sortBy' => $sortBy,
            'sortDirection' => $sortDirection,
            'types' => $types,
            'types.*' => $typesItemRules,
        ];
    }

    protected function failedValidation(Validator $validator): void
    {
        abort_if($validator->errors()->has('uid'), 404);

        parent::failedValidation($validator);
    }
}
