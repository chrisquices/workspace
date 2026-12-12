<?php

namespace App\Http\Requests\Users;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateUserRequest extends FormRequest
{

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $name = ['required', 'string', 'max:255'];
        $email = ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore((int) $this->route('id'))];
        $roleIds = ['present', 'array'];
        $roleId = ['integer', 'distinct', 'exists:roles,id'];

        return [
            'name' => $name,
            'email' => $email,
            'roleIds' => $roleIds,
            'roleIds.*' => $roleId,
        ];
    }
}
