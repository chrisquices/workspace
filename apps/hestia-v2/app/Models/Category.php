<?php

namespace App\Models;

use App\Enums\Module;
use App\Services\CategoryService;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $uid
 * @property string $module
 * @property int|null $order
 * @property string $name
 * @property string $slug
 * @property string $icon
 * @property array|null $data
 * @property bool $is_default
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Collection<int, File> $files
 * @property-read Collection<int, Bookmark> $bookmarks
 * @property-read Collection<int, Download> $downloads
 * @property-read Collection<int, Key> $keys
 * @property-read Collection<int, Note> $notes
 * @property-read Collection<int, Contact> $contacts
 * @property-read Collection<int, IndexItem> $indexItems
 */
class Category extends Model
{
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

    public function contacts(): HasMany
    {
        return $this->hasMany(Contact::class);
    }

    public function indexItems(): HasMany
    {
        return $this->hasMany(IndexItem::class);
    }

    protected static function booted(): void
    {
        $ensureDefault = function (Category $category): void {
            $module = Module::tryFrom($category->module);

            if ($module !== null) {
                CategoryService::ensureDefaultCategoryExistsForModule($module);
            }
        };

        static::created($ensureDefault);
        static::deleted($ensureDefault);
    }
}
