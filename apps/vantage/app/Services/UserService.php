<?php

namespace App\Services;

use App\Models\Staff;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class UserService
{

    /** @return Collection<int, User> */
    public function getUsers(): Collection
    {
        return User::query()
            ->with(['roles:id,name', 'staff:id,uid,user_id,name,last_name,status'])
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
            $user->delete();
        });
    }

    private function linkStaff(int $userId, ?string $staffUid): void
    {
        $staff = $staffUid === null ? null : Staff::query()
            ->where('uid', $staffUid)
            ->lockForUpdate()
            ->firstOrFail();

        if ($staff !== null && $staff->user_id !== null && $staff->user_id !== $userId) {
            throw ValidationException::withMessages([
                'staffUid' => 'This staff member is already linked to another user.',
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
