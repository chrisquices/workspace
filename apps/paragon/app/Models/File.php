<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class File extends Model
{
    use SoftDeletes;

    protected $table = 'files';

    protected $guarded = ['id'];

    protected $fillable = [];

    protected $hidden = [];

    protected $casts = [
        'user_id' => 'integer',
        'space_id' => 'integer',
        'collection_id' => 'integer',
        'parent_id' => 'integer',
        'size' => 'integer',
        'width' => 'integer',
        'height' => 'integer',
        'duration' => 'float',
        'supports_thumbnail' => 'boolean',
        'thumbnail_pending' => 'boolean',
    ];

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<Space, $this> */
    public function space(): BelongsTo
    {
        return $this->belongsTo(Space::class);
    }

    /** @return BelongsTo<Collection, $this> */
    public function collection(): BelongsTo
    {
        return $this->belongsTo(Collection::class);
    }

    /** @return BelongsTo<File, $this> */
    public function parent(): BelongsTo
    {
        return $this->belongsTo(File::class, 'parent_id');
    }

    /** @return HasMany<File, $this> */
    public function children(): HasMany
    {
        return $this->hasMany(File::class, 'parent_id');
    }

    /** @return BelongsToMany<Tag, $this> */
    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(Tag::class, table: 'file_tags')
            ->join('tag_groups', 'tag_groups.id', '=', 'tags.tag_group_id')
            ->select(['tags.*', 'tag_groups.category as category'])
            ->orderBy('tag_groups.sort_order')
            ->orderByRaw('tags.sort_order IS NULL')
            ->orderBy('tags.sort_order')
            ->orderBy('tags.name')
            ->orderBy('tags.id');
    }

    /** @return HasMany<File, $this> */
    public function previewFiles(): HasMany
    {
        return $this->children()
            ->where('mime_type', '!=', 'inode/directory')
            ->whereNotNull('thumbnail_path')
            ->orderByRaw('LOWER(name)')
            ->orderBy('id')
            ->limit(4);
    }
}
