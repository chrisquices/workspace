<?php

namespace App\Http\Requests\Collection;

use App\Services\SpaceService;
use Illuminate\Foundation\Http\FormRequest;

class UpdateCollectionRequest extends FormRequest
{
    public function authorize(SpaceService $spaceService): bool
    {
        $user = $this->user();

        return $user !== null && $user->can('update', $spaceService->getSpace($user->id, (string) $this->route('spaceUid')));
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
        ];
    }
}
