<?php

namespace App\Http\Requests\Code;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

class ReplyFormCodeRequest extends FormCodeRequest
{

    /** @return array<string, list<string|ValidationRule|Closure>> */
    public function rules(): array
    {
        $rules = parent::rules();
        $answer = ['present', 'array', 'max:100'];
        $value = [function (string $attribute, mixed $value, Closure $fail): void {
            if (is_string($value) || is_bool($value) || is_int($value) || is_float($value)) {
                return;
            }
            if (is_array($value) && array_is_list($value) && count($value) <= 100 && array_all($value, function (mixed $item): bool {
                return is_string($item);
            })) {
                return;
            }
            $fail('Answers must be text, numbers, choices, or a boolean.');
        }];

        $rules['answer'] = $answer;
        $rules['answer.*'] = $value;

        return $rules;
    }
}
