<?php

namespace App\Services;

use App\Models\Department;
use Illuminate\Database\Eloquent\Collection;

class DepartmentService
{

    /** @return Collection<int, Department> */
    public function getDepartments(): Collection
    {
        return Department::query()
            ->orderBy('name')
            ->get();
    }

    public function store(string $uid, string $name): void
    {
        Department::query()
            ->create([
                'uid' => $uid,
                'name' => $name,
            ]);
    }

    public function update(string $uid, string $name): void
    {
        Department::query()
            ->where('uid', $uid)
            ->firstOrFail()
            ->update([
                'name' => $name,
            ]);
    }

    public function delete(string $uid): void
    {
        Department::query()
            ->where('uid', $uid)
            ->firstOrFail()
            ->delete();
    }
}
