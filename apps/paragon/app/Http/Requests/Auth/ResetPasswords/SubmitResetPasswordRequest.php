<?php

namespace App\Http\Requests\Auth\ResetPasswords;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;

class SubmitResetPasswordRequest extends FormRequest
{

    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $user = $this->user();

        return $user === null;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $token = ['required'];
        $email = ['required', 'email'];
        $password = ['required', 'string', Password::default(), 'confirmed'];

        return [
            'token' => $token,
            'email' => $email,
            'password' => $password,
        ];
    }
}
