<?php

namespace App\Services;

use App\Models\Staff;
use Illuminate\Database\Eloquent\Collection;

class StaffService
{

    /** @return Collection<int, Staff> */
    public function getStaff(): Collection
    {
        return Staff::query()
            ->orderBy('name')
            ->orderBy('last_name')
            ->get();
    }

    public function store(string $uid, string $name, string $lastName, string $status): void
    {
        Staff::query()
            ->insertOrIgnore([
                'uid' => $uid,
                'name' => $name,
                'last_name' => $lastName,
                'status' => $status,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
    }

    public function update(string $uid, string $name, string $lastName, string $status): void
    {
        Staff::query()
            ->where('uid', $uid)
            ->firstOrFail()
            ->update([
                'name' => $name,
                'last_name' => $lastName,
                'status' => $status,
            ]);
    }

    public function delete(string $uid): void
    {
        Staff::query()
            ->where('uid', $uid)
            ->firstOrFail()
            ->delete();
    }
}
