<?php

namespace App\Services;

use App\Models\Role;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class UserService
{
    public function isAdministrator(int $id): bool
    {
        return User::query()
            ->whereKey($id)
            ->whereHas('roles', function ($query): void {
                $query->where('name', 'Administrator');
            })
            ->exists();
    }

    /** @return Collection<int, User> */
    public function getUsers(): Collection
    {
        return User::query()
            ->with(['roles:id,name', 'staff:id,uid,user_id'])
            ->orderBy('name')
            ->get();
    }

    /** @param list<int> $roleIds */
    public function createUser(string $name, string $email, string $password, array $roleIds, ?string $staffUid): void
    {
        DB::transaction(function () use ($name, $email, $password, $roleIds, $staffUid): void {
            $user = User::query()
                ->create([
                    'name' => $name,
                    'email' => $email,
                    'password' => $password,
                ]);
            $user->roles()->sync($roleIds);
            $this->linkStaff($user->id, $staffUid);
        });
    }

    /** @param list<int> $roleIds */
    public function updateUser(int $id, string $name, string $email, array $roleIds, ?string $staffUid): void
    {
        DB::transaction(function () use ($id, $name, $email, $roleIds, $staffUid): void {
            $user = User::query()
                ->whereKey($id)
                ->lockForUpdate()
                ->firstOrFail();
            $this->ensureAdministratorRemains($id, $roleIds);
            if ($user->email !== $email) {
                $user->email_verified_at = null;
            }
            $user->update([
                'name' => $name,
                'email' => $email,
            ]);
            $user->roles()->sync($roleIds);
            $this->linkStaff($user->id, $staffUid);
        });
    }

    public function deleteUser(int $id): void
    {
        DB::transaction(function () use ($id): void {
            $user = User::query()
                ->whereKey($id)
                ->lockForUpdate()
                ->firstOrFail();
            $this->ensureAdministratorRemains($id, [], 'id');
            $user->delete();
        });
    }

    /** @param list<int> $roleIds */
    private function ensureAdministratorRemains(int $id, array $roleIds, string $errorKey = 'role_ids'): void
    {
        $administrator = Role::query()
            ->where('name', 'Administrator')
            ->lockForUpdate()
            ->first();
        if ($administrator === null || in_array($administrator->id, $roleIds, true) || ! $this->isAdministrator($id)) {
            return;
        }

        $count = User::query()
            ->whereHas('roles', function ($query): void {
                $query->where('name', 'Administrator');
            })
            ->count();
        if ($count <= 1) {
            throw ValidationException::withMessages([
                $errorKey => 'At least one administrator must remain.',
            ]);
        }
    }

    private function linkStaff(int $userId, ?string $staffUid): void
    {
        $staff = $staffUid === null ? null : Staff::query()
            ->where('uid', $staffUid)
            ->lockForUpdate()
            ->firstOrFail();

        if ($staff !== null && $staff->user_id !== null && $staff->user_id !== $userId) {
            throw ValidationException::withMessages([
                'staff_uid' => 'This staff member is already linked to another user.',
            ]);
        }

        Staff::query()
            ->where('user_id', $userId)
            ->when($staff !== null, function ($query) use ($staff): void {
                $query->where('id', '!=', $staff->id);
            })
            ->update([
                'user_id' => null,
            ]);

        if ($staff !== null && $staff->user_id !== $userId) {
            $staff->update([
                'user_id' => $userId,
            ]);
        }
    }

    public function store(string $name, string $email, string $password, bool $isSuperadmin = false): void
    {
        User::query()
            ->insertOrIgnore([
                'name' => $name,
                'email' => $email,
                'password' => $password,
                'is_superadmin' => $isSuperadmin,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
    }
}
