<?php

namespace App\Http\Requests\Roles;

use App\Models\Role;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreRoleRequest extends FormRequest
{

    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null && $user->can('create', Role::class);
    }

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
