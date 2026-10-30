<?php

namespace App\Http\Requests\User;

use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

class StoreUserRequest extends FormRequest
{

    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null && $user->can('manage-system') && $user->can('create', User::class);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $name = ['required', 'string', 'max:255'];
        $email = ['required', 'email', 'max:255', 'unique:users,email'];
        $password = ['required', 'string', Password::defaults()];
        $role_ids = ['present', 'array'];
        $role_id = ['integer', 'distinct', 'exists:roles,id'];
        $staff_uid = ['nullable', 'uuid', 'exists:staffs,uid'];

        return [
            'name' => $name,
            'email' => $email,
            'password' => $password,
            'role_ids' => $role_ids,
            'role_ids.*' => $role_id,
            'staff_uid' => $staff_uid,
        ];
    }
}
