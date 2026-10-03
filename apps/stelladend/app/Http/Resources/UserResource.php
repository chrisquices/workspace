<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $this->resource;

        // Email
        $email = $this->whenHas('email');

        return [

            // Email
            'email' => $email,
        ];
    }
}
