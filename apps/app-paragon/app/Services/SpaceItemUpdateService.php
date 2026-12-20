<?php

namespace App\Services;

use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\DB;
use Throwable;

class SpaceItemUpdateService
{
    public const EVENT = 'space-items.updated';

    public static function channelName(int $userId, int $spaceId): string
    {
        return "users.{$userId}.spaces.{$spaceId}.items";
    }

    public static function publish(int $userId, int $spaceId): void
    {
        DB::afterCommit(function () use ($userId, $spaceId): void {
            try {
                Broadcast::private(self::channelName($userId, $spaceId))->as(self::EVENT)->sendNow();
            } catch (Throwable $exception) {
                report($exception);
            }
        });
    }
}
