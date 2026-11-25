<?php

namespace App\Console\Commands;

use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('generations:sync')]
#[Description('Sync Pixelforge generations without deleting local records')]
class SyncGenerations extends Command
{
    public function handle(): int
    {

        // app(\App\Services\GenerationService::class)->syncGenerations();

        $this->info('Generation sync skipped.');

        return self::SUCCESS;
    }
}
