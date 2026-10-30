<?php

namespace App\Services;

use App\Models\Setting;

class SettingService
{
    public function getSettings(): Setting
    {
        return Setting::query()
            ->firstOrCreate()
            ->refresh();
    }

    public function getEditor(): ?string
    {
        return $this->getSettings()->editor;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(array $data): void
    {
        $this->getSettings()->update($data);
    }
}
