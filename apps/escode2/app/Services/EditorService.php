<?php

namespace App\Services;

use Illuminate\Support\Facades\Process;
use InvalidArgumentException;

class EditorService
{
    public function open(string $editor, string $directory, string $path): void
    {
        [$application, $binary] = match ($editor) {
            'phpstorm' => ['PhpStorm', 'phpstorm'],
            'vscode' => ['Visual Studio Code', 'code'],
            'cursor' => ['Cursor', 'cursor'],
            default => throw new InvalidArgumentException('Choose an editor in Settings before opening a file.'),
        };

        $project = realpath($directory);

        if ($project === false || ! is_dir($project)) {
            throw new InvalidArgumentException('The project folder is no longer available.');
        }

        $file = str_contains($path, "\0") ? false : realpath($project.DIRECTORY_SEPARATOR.$path);

        if ($file === false || ! is_file($file)) {
            throw new InvalidArgumentException('This file no longer exists on disk and cannot be opened.');
        }

        if (! str_starts_with($file, rtrim($project, DIRECTORY_SEPARATOR).DIRECTORY_SEPARATOR)) {
            throw new InvalidArgumentException('The selected file is outside this project.');
        }

        // Send the project before the file so the editor opens it with its project tree.
        // macOS resolves installed applications without requiring a shell command in PATH.
        $command = PHP_OS_FAMILY === 'Darwin'
            ? ['/usr/bin/open', '-na', $application, '--args', $project, $file]
            : [$binary, $project, $file];

        Process::path($project)->timeout(15)->run($command)->throw();
    }
}
