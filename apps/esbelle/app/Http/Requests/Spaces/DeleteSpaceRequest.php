<?php

namespace App\Http\Requests\Spaces;

use App\Services\SpaceService;
use Illuminate\Foundation\Http\FormRequest;

class DeleteSpaceRequest extends FormRequest
{
    public function authorize(SpaceService $spaceService): bool
    {
        $user = $this->user();

        return $user !== null && $user->can('delete', $spaceService->getSpace($user->id, (string) $this->route('uid')));
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [];
    }
}
