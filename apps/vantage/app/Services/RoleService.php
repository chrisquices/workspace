<?php

namespace App\Services;

use App\Models\Role;
use Illuminate\Database\Eloquent\Collection;

class RoleService
{

    /** @return Collection<int, Role> */
    public function getRoles(): Collection
    {
        return Role::query()
            ->orderBy('name')
            ->get();
    }

    public function store(string $name): void
    {
        Role::query()
            ->create([
                'name' => $name,
            ]);
    }

    public function update(int $id, string $name): void
    {
        Role::query()
            ->findOrFail($id)
            ->update([
                'name' => $name,
            ]);
    }

    public function delete(int $id): void
    {
        Role::query()
            ->findOrFail($id)
            ->delete();
    }
}
