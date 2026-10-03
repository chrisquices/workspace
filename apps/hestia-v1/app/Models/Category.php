<?php

namespace App\Models;

use App\Services\CategoryService;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    use HasFactory;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'data' => 'array',
            'is_default' => 'boolean',
        ];
    }

    public function files(): HasMany
    {
        return $this->hasMany(File::class);
    }

    public function bookmarks(): HasMany
    {
        return $this->hasMany(Bookmark::class);
    }

    public function indexSections(): HasMany
    {
        return $this->hasMany(IndexSection::class);
    }

    public function downloads(): HasMany
    {
        return $this->hasMany(Download::class);
    }

    public function keys(): HasMany
    {
        return $this->hasMany(Key::class);
    }

    public function notes(): HasMany
    {
        return $this->hasMany(Note::class);
    }

    protected static function booted(): void
    {
        static::created(fn () => CategoryService::ensureDefaultCategoryExistsInAllModules());
        static::updated(fn () => CategoryService::ensureDefaultCategoryExistsInAllModules());
        static::deleted(fn () => CategoryService::ensureDefaultCategoryExistsInAllModules());
    }
}
