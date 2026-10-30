<?php

namespace App\Http\Requests\Staff;

use App\Models\Staff;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateStaffRequest extends FormRequest
{

    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null && $user->can('update', Staff::class);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $name = ['required', 'string', 'max:255'];
        $last_name = ['required', 'string', 'max:255'];
        $status = ['required', 'in:active,inactive'];

        return [
            'name' => $name,
            'last_name' => $last_name,
            'status' => $status,
        ];
    }
}
