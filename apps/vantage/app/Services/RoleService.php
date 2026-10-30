<?php

namespace App\Services;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RoleService
{

    /** @return Collection<int, Role> */
    public function getRoles(): Collection
    {
        return Role::query()
            ->with('permissions:id,name,module,label')
            ->orderBy('name')
            ->get();
    }

    /** @param array<int, int> $permissionIds */
    public function store(string $name, array $permissionIds): void
    {
        DB::transaction(function () use ($name, $permissionIds): void {
            $role = Role::query()
                ->create([
                    'name' => $name,
                ]);
            $role->permissions()->sync($permissionIds);
        });
    }

    /** @param array<int, int> $permissionIds */
    public function update(int $id, string $name, array $permissionIds): void
    {
        DB::transaction(function () use ($id, $name, $permissionIds): void {
            $role = Role::query()
                ->findOrFail($id);
            if ($role->name === 'Administrator' && $name !== $role->name) {
                throw ValidationException::withMessages([
                    'name' => 'The Administrator role cannot be renamed.',
                ]);
            }
            $role->update([
                'name' => $name,
            ]);
            $role->permissions()->sync($permissionIds);
        });
    }

    public function delete(int $id): void
    {
        $role = Role::query()
            ->findOrFail($id);
        if ($role->name === 'Administrator') {
            throw ValidationException::withMessages([
                'name' => 'The Administrator role cannot be deleted.',
            ]);
        }
        $role->delete();
    }

    public function seedAdministrator(string $email): void
    {
        $role = Role::query()
            ->firstOrCreate([
                'name' => 'Administrator',
            ]);
        $user = User::query()
            ->where('email', $email)
            ->firstOrFail();
        $user->roles()->syncWithoutDetaching([$role->id]);
    }
}
