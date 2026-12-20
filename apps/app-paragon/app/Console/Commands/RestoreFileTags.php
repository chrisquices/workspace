<?php

namespace App\Console\Commands;

use App\Services\FileTagService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Throwable;

#[Signature('files:restore-tags')]
#[Description('Replace file tags using the saved SHA-256 archive')]
class RestoreFileTags extends Command
{
    public function __construct(private readonly FileTagService $fileTagService)
    {
        parent::__construct();
    }

    public function handle(): int
    {
        try {
            $result = $this->fileTagService->restoreTags();
        } catch (Throwable $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        foreach ($result['errors'] as $error) {
            $this->error($error);
        }

        $this->info("Restored tags for {$result['restored']} files.");

        return $result['errors'] === [] ? self::SUCCESS : self::FAILURE;
    }
}
