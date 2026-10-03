<?php

namespace App\Console\Commands;

use App\Services\FileService;
use Illuminate\Console\Command;

class BackfillFileDimensions extends Command
{
    protected $signature = 'app:backfill-file-dimensions';

    protected $description = 'Store image dimensions for existing library files';

    public function handle(FileService $fileService): int
    {
        $result = $fileService->backfillImageDimensions();
        $this->info("Updated {$result['updated']} images; {$result['failed']} failed.");

        return $result['failed'] > 0 ? self::FAILURE : self::SUCCESS;
    }
}
