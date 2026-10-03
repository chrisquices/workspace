<?php

use App\Models\Category;
use App\Models\File as FileRecord;
use App\Services\DriveService;
use App\Services\FileService;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeCategory(string $module = 'drive'): Category
{
    return Category::create([
        'uid' => (string) Str::uuid(),
        'name' => 'Test Library',
        'slug' => 'test-library-'.uniqid(),
        'module' => $module,
        'is_default' => true,
        'order' => 1,
    ]);
}

function makeFolder(Category $category, ?FileRecord $parent = null, string $name = 'MyFolder'): FileRecord
{
    $path = $parent ? "{$parent->path}/{$name}" : $name;

    return FileRecord::create([
        'uid' => (string) Str::uuid(),
        'category_id' => $category->id,
        'parent_id' => $parent?->id,
        'name' => $name,
        'slug' => Str::slug($name),
        'path' => $path,
        'is_folder' => true,
        'size' => 0,
    ]);
}

function makeFile(Category $category, ?FileRecord $parent = null, string $name = 'video', string $ext = 'mp4'): FileRecord
{
    $segment = "{$name}.{$ext}";
    $path = $parent ? "{$parent->path}/{$segment}" : $segment;

    return FileRecord::create([
        'uid' => (string) Str::uuid(),
        'category_id' => $category->id,
        'parent_id' => $parent?->id,
        'name' => $name,
        'slug' => Str::slug($name),
        'extension' => $ext,
        'path' => $path,
        'is_folder' => false,
        'size' => 1024,
    ]);
}

// ---------------------------------------------------------------------------
// storeFolder
// ---------------------------------------------------------------------------

it('storeFolder sets parent_id to null for root folders', function () {
    Storage::fake('data');
    $category = makeCategory();

    $result = FileService::storeFolder($category->uid, 'RootFolder');

    expect($result['success'])->toBeTrue();

    $folder = FileRecord::where('path', 'RootFolder')->first();
    expect($folder)->not->toBeNull()
        ->and($folder->parent_id)->toBeNull();
});

it('storeFolder sets parent_id to parent folder id for nested folders', function () {
    Storage::fake('data');
    $category = makeCategory();
    $parent = makeFolder($category, null, 'ParentFolder');

    // Pre-create parent on fake disk so existence check passes
    Storage::disk('data')->makeDirectory("{$category->module}/{$category->slug}/ParentFolder");

    $result = FileService::storeFolder($category->uid, 'ChildFolder', $parent->uid);

    expect($result['success'])->toBeTrue();

    $child = FileRecord::where('path', 'ParentFolder/ChildFolder')->first();
    expect($child)->not->toBeNull()
        ->and($child->parent_id)->toBe($parent->id);
});

// ---------------------------------------------------------------------------
// renameFile — rebuildPaths
// ---------------------------------------------------------------------------

it('renameFile updates path via rebuildPaths without path string manipulation', function () {
    Storage::fake('data');
    $category = makeCategory();

    $folder = makeFolder($category, null, 'Shows');
    $child = makeFolder($category, $folder, 'Season 1');
    $file = makeFile($category, $child, 'episode', 'mkv');

    // Fake the disk so the move succeeds
    Storage::disk('data')->makeDirectory("{$category->module}/{$category->slug}/Shows/Season 1");
    Storage::disk('data')->put("{$category->module}/{$category->slug}/Shows/Season 1/episode.mkv", 'data');

    $result = FileService::renameFile($folder->uid, 'Movies');

    expect($result['success'])->toBeTrue();

    $folder->refresh();
    $child->refresh();
    $file->refresh();

    expect($folder->name)->toBe('Movies')
        ->and($folder->path)->toBe('Movies')
        ->and($child->path)->toBe('Movies/Season 1')
        ->and($file->path)->toBe('Movies/Season 1/episode.mkv');
});

it('renameFile preserves parent_id relationships when rebuilding paths', function () {
    Storage::fake('data');
    $category = makeCategory();

    $folder = makeFolder($category, null, 'OldName');
    $child = makeFolder($category, $folder, 'Sub');

    Storage::disk('data')->makeDirectory("{$category->module}/{$category->slug}/OldName/Sub");

    FileService::renameFile($folder->uid, 'NewName');

    $child->refresh();
    expect($child->parent_id)->toBe($folder->id);
});

// ---------------------------------------------------------------------------
// moveFile — parent_id update
// ---------------------------------------------------------------------------

it('moveFile updates parent_id to the target folder id', function () {
    Storage::fake('data');
    $category = makeCategory();

    $source = makeFolder($category, null, 'SourceFolder');
    $target = makeFolder($category, null, 'TargetFolder');

    Storage::disk('data')->makeDirectory("{$category->module}/{$category->slug}/SourceFolder");
    Storage::disk('data')->makeDirectory("{$category->module}/{$category->slug}/TargetFolder");

    $result = FileService::moveFile($source->uid, $target->uid);

    expect($result['success'])->toBeTrue();

    $source->refresh();
    expect($source->parent_id)->toBe($target->id)
        ->and($source->path)->toBe('TargetFolder/SourceFolder');
});

it('moveFile rebuilds descendant paths after move', function () {
    Storage::fake('data');
    $category = makeCategory();

    $folder = makeFolder($category, null, 'Folder');
    $child = makeFile($category, $folder, 'clip', 'mp4');
    $target = makeFolder($category, null, 'Target');

    Storage::disk('data')->makeDirectory("{$category->module}/{$category->slug}/Folder");
    Storage::disk('data')->put("{$category->module}/{$category->slug}/Folder/clip.mp4", 'data');
    Storage::disk('data')->makeDirectory("{$category->module}/{$category->slug}/Target");

    FileService::moveFile($folder->uid, $target->uid);

    $folder->refresh();
    $child->refresh();

    expect($folder->path)->toBe('Target/Folder')
        ->and($child->path)->toBe('Target/Folder/clip.mp4')
        ->and($child->parent_id)->toBe($folder->id);
});

it('moveFile prevents moving a folder into its own descendant', function () {
    $category = makeCategory();
    $parent = makeFolder($category, null, 'Parent');
    $child = makeFolder($category, $parent, 'Child');

    $result = FileService::moveFile($parent->uid, $child->uid);

    expect($result['success'])->toBeFalse()
        ->and($result['message'])->toContain('Cannot move a folder into itself');
});

it('moveFile propagates category_id to descendants on cross-category move', function () {
    Storage::fake('data');
    $catA = makeCategory('drive');
    $catB = makeCategory('drive');

    $folder = makeFolder($catA, null, 'MyFolder');
    $child = makeFile($catA, $folder, 'note', 'txt');
    $target = makeFolder($catB, null, 'Inbox');

    Storage::disk('data')->makeDirectory("{$catA->module}/{$catA->slug}/MyFolder");
    Storage::disk('data')->put("{$catA->module}/{$catA->slug}/MyFolder/note.txt", 'data');
    Storage::disk('data')->makeDirectory("{$catB->module}/{$catB->slug}/Inbox");

    FileService::moveFile($folder->uid, $target->uid);

    $child->refresh();
    expect($child->category_id)->toBe($catB->id);
});

// ---------------------------------------------------------------------------
// deleteFile — parent_id-based cascade
// ---------------------------------------------------------------------------

it('deleteFile removes all descendants by parent_id chain', function () {
    Storage::fake('data');
    $category = makeCategory();

    $folder = makeFolder($category, null, 'Root');
    $sub = makeFolder($category, $folder, 'Sub');
    $file = makeFile($category, $sub, 'doc', 'pdf');

    Storage::disk('data')->makeDirectory("{$category->module}/{$category->slug}/Root/Sub");
    Storage::disk('data')->put("{$category->module}/{$category->slug}/Root/Sub/doc.pdf", 'data');

    $folderDbId = $folder->id;
    $subDbId = $sub->id;
    $fileDbId = $file->id;

    $result = FileService::deleteFile($folder->uid);

    expect($result['success'])->toBeTrue();

    expect(FileRecord::withTrashed()->whereIn('id', [$folderDbId, $subDbId, $fileDbId])->count())->toBe(0);
});

// ---------------------------------------------------------------------------
// DriveService — getDriveItems
// ---------------------------------------------------------------------------

it('getDriveItems returns root items using whereNull(parent_id)', function () {
    $category = makeCategory();
    $rootFolder = makeFolder($category, null, 'Root');
    $rootFile = makeFile($category, null, 'toplevel', 'jpg');
    $nestedFile = makeFile($category, $rootFolder, 'nested', 'jpg');

    $items = DriveService::getDriveItems($category->uid);

    $uids = array_column($items, 'uid');
    expect($uids)->toContain($rootFolder->uid)
        ->toContain($rootFile->uid)
        ->not->toContain($nestedFile->uid);
});

it('getDriveItems returns direct children by parent_id', function () {
    $category = makeCategory();
    $parent = makeFolder($category, null, 'Parent');
    $directChild = makeFile($category, $parent, 'direct', 'mp4');
    $deepFolder = makeFolder($category, $parent, 'DeepSub');
    $deepFile = makeFile($category, $deepFolder, 'deep', 'mp4');

    $items = DriveService::getDriveItems($parent->uid);

    $uids = array_column($items, 'uid');
    expect($uids)->toContain($directChild->uid)
        ->toContain($deepFolder->uid)
        ->not->toContain($deepFile->uid);
});

// ---------------------------------------------------------------------------
// DriveService — getBreadcrumbs
// ---------------------------------------------------------------------------

it('getBreadcrumbs builds chain via parent_id without path parsing', function () {
    $category = makeCategory();
    $lvl1 = makeFolder($category, null, 'Level1');
    $lvl2 = makeFolder($category, $lvl1, 'Level2');
    $lvl3 = makeFolder($category, $lvl2, 'Level3');

    $breadcrumbs = DriveService::getBreadcrumbs($lvl3->uid);

    expect($breadcrumbs)->toHaveCount(4) // category + 3 levels
        ->and($breadcrumbs[0]['uid'])->toBe($category->uid)
        ->and($breadcrumbs[1]['uid'])->toBe($lvl1->uid)
        ->and($breadcrumbs[2]['uid'])->toBe($lvl2->uid)
        ->and($breadcrumbs[3]['uid'])->toBe($lvl3->uid);
});

// ---------------------------------------------------------------------------
// DriveService — getSidebarItems
// ---------------------------------------------------------------------------

it('getSidebarItems resolves parentUid via parent_id not path parsing', function () {
    $category = makeCategory('drive');
    $parent = makeFolder($category, null, 'Parent');
    $child = makeFolder($category, $parent, 'Child');

    $items = DriveService::getSidebarItems();

    $childItem = collect($items)->firstWhere('uid', $child->uid);
    expect($childItem)->not->toBeNull()
        ->and($childItem['parentUid'])->toBe($parent->uid);
});

// ---------------------------------------------------------------------------
// Invariant: path always matches parent_id chain
// ---------------------------------------------------------------------------

it('path stays consistent with parent_id chain after a chain of renames', function () {
    Storage::fake('data');
    $category = makeCategory();

    $a = makeFolder($category, null, 'A');
    $b = makeFolder($category, $a, 'B');
    $c = makeFile($category, $b, 'file', 'txt');

    Storage::disk('data')->makeDirectory("{$category->module}/{$category->slug}/A/B");
    Storage::disk('data')->put("{$category->module}/{$category->slug}/A/B/file.txt", 'data');

    FileService::renameFile($a->uid, 'Alpha');

    $b->refresh();
    $c->refresh();

    // Verify path == parent_path / segment for each node
    $a->refresh();
    $bParent = FileRecord::find($b->parent_id);
    $cParent = FileRecord::find($c->parent_id);

    expect($b->path)->toBe($bParent->path.'/B')
        ->and($c->path)->toBe($cParent->path.'/file.txt');
});
