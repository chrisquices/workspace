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
            'spaceUid' => $this->route('spaceUid'),
        ]);
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        $spaceUid = ['required', 'string', 'regex:/\A(?:sp|co|fo)-[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}\z/'];

        if ($this->routeIs('spaces.trash')) {
            $spaceUid[] = 'starts_with:sp-';
        }

        $search = ['nullable', 'string', 'max:255'];

        return [
            'spaceUid' => $spaceUid,
            'search' => $search,
        ];
    }

    protected function failedValidation(Validator $validator): void
    {
        abort_if($validator->errors()->has('spaceUid'), 404);

        parent::failedValidation($validator);
    }
}
