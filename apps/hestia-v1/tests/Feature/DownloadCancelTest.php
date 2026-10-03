<?php

use App\Models\Download;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

test('cancelling a download updates status to cancelled', function () {
    $download = Download::create([
        'uid' => Str::uuid()->toString(),
        'source' => 'youtube',
        'url' => 'https://youtube.com/watch?v=test',
        'status' => 'queued',
        'downloaded_items' => 0,
        'total_items' => 0,
    ]);

    $this->post(route('downloads.cancel'), ['downloadUid' => $download->uid])
        ->assertRedirect();

    expect($download->fresh()->status)->toBe('cancelled');
});

test('cancelling a download deletes related job from jobs table', function () {
    $uid = Str::uuid()->toString();

    $download = Download::create([
        'uid' => $uid,
        'source' => 'youtube',
        'url' => 'https://youtube.com/watch?v=test',
        'status' => 'queued',
        'downloaded_items' => 0,
        'total_items' => 0,
    ]);

    DB::table('jobs')->insert([
        'queue' => 'default',
        'payload' => json_encode(['uid' => $uid, 'displayName' => 'TestJob']),
        'attempts' => 0,
        'reserved_at' => null,
        'available_at' => now()->timestamp,
        'created_at' => now()->timestamp,
    ]);

    expect(DB::table('jobs')->where('payload', 'LIKE', '%"uid":"'.$uid.'"%')->count())->toBe(1);

    $this->post(route('downloads.cancel'), ['downloadUid' => $download->uid])
        ->assertRedirect();

    expect(DB::table('jobs')->where('payload', 'LIKE', '%"uid":"'.$uid.'"%')->count())->toBe(0);
});
