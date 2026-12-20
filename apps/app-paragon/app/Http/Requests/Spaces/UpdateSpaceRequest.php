<?php

namespace App\Http\Requests\Spaces;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateSpaceRequest extends FormRequest
{

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        $types = config('paragon.space_types');
        $type = $this->input('type');
        $image = ['bail', 'nullable', 'file', 'mimes:'.implode(',', config('paragon.supported_file_formats.image')), 'dimensions:min_width=1,min_height=1'];

        $rules = [
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'type' => ['required', 'string', Rule::in(array_keys($types))],
            'profileImage' => $image,
            'bannerImage' => $image,
            'removeProfileImage' => ['boolean'],
            'removeBannerImage' => ['boolean'],
        ];

        if (is_string($type) && ($types[$type]['single_family'] ?? false)) {
            $extensions = array_merge(...array_values(config('paragon.supported_file_formats')));
            $rules['allowedExtensions'] = ['required', 'array', 'list', 'max:200'];
            $rules['allowedExtensions.*'] = ['required', 'string', 'max:20', 'distinct', 'regex:/\A[a-z0-9]+\z/', Rule::in($extensions)];
        }

        return $rules;
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $selected = $validator->validated()['allowedExtensions'] ?? null;
                if ($selected === null) {
                    return;
                }

                foreach (config('paragon.supported_file_formats') as $family) {
                    if (array_diff($selected, $family) === []) {
                        return;
                    }
                }

                $validator->errors()->add('allowedExtensions', 'Choose formats from just one file family.');
            },
        ];
    }
}
