<?php

namespace App\Http\Requests\Roles;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreRoleRequest extends FormRequest
{

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $name = ['required', 'string', 'max:255', 'unique:roles,name'];
        $permissionIds = ['present', 'array'];
        $permissionId = ['integer', 'distinct', 'exists:permissions,id'];

        return [
            'name' => $name,
            'permissionIds' => $permissionIds,
            'permissionIds.*' => $permissionId,
        ];
    }
}
