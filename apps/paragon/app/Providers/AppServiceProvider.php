<?php

namespace App\Providers;

use App\Models\Department;
use App\Models\Role;
use App\Models\Staff;
use App\Models\User;
use App\Policies\DepartmentPolicy;
use App\Policies\OverworldPolicy;
use App\Policies\RolePolicy;
use App\Policies\StaffPolicy;
use App\Policies\UserPolicy;
use App\Policies\ZonePolicy;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{

    /**
     * Register any application services.
     */
    public function register(): void
    {

        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        Gate::before(function (User $user): ?bool {
            return $user->is_superadmin ? true : null;
        });

        Gate::define('view-zones', [ZonePolicy::class, 'view']);
        Gate::define('view-overworld', [OverworldPolicy::class, 'view']);
        Gate::define('manage-overworld', [OverworldPolicy::class, 'manage']);
        Gate::define('manage-zones', [ZonePolicy::class, 'manage']);
        Gate::policy(Department::class, DepartmentPolicy::class);
        Gate::policy(Role::class, RolePolicy::class);
        Gate::policy(Staff::class, StaffPolicy::class);
        Gate::policy(User::class, UserPolicy::class);
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(app()->isProduction());

        Password::defaults(function (): ?Password {
            return app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null;
        });
    }
}
