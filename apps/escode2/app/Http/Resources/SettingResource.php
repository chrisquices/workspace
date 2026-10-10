<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SettingResource extends JsonResource
{

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $theme = $this->whenHas('theme');
        $editor = $this->whenHas('editor');

        return [
            'theme' => $theme,
            'editor' => $editor,
        ];
    }
}
