<?php

namespace App\Services;

use Illuminate\Contracts\Process\ProcessResult;
use Illuminate\Support\Facades\Process;
use InvalidArgumentException;

/**
 * @phpstan-type FileDiff array{file: string, status: 'added'|'deleted'|'modified', patch: string, additions: int, deletions: int}
 */
class GitService
{

    /**
     * @return array{unstaged: list<FileDiff>, staged: list<FileDiff>}
     */
    public function changes(string $directory): array
    {
        $root = $this->root($directory);
        $changes = [
            'unstaged' => [],
            'staged' => [],
        ];

        foreach ($this->status($root) as $group => $files) {
            foreach ($files as $path => $status) {
                $changes[$group][] = $this->diff($root, $path, $status, $group === 'staged');
            }
        }

        return $changes;
    }

    public function stageFile(string $directory, string $path): void
    {
        $root = $this->root($directory);

        if (! isset($this->status($root)['unstaged'][$path])) {
            throw new InvalidArgumentException('This file no longer has unstaged changes. Refresh and try again.');
        }

        $this->run($root, ['add', '--', $path])->throw();
    }

    public function unstageFile(string $directory, string $path): void
    {
        $root = $this->root($directory);

        if (! isset($this->status($root)['staged'][$path])) {
            throw new InvalidArgumentException('This file no longer has staged changes. Refresh and try again.');
        }

        $head = $this->run($root, ['rev-parse', '--verify', '--quiet', 'HEAD']);

        if ($head->successful()) {
            $this->run($root, ['restore', '--staged', '--', $path])->throw();

            return;
        }

        $head->throwIf($head->exitCode() !== 1);

        // Before the first commit, remove only the index entry and keep the file on disk.
        $this->run($root, ['rm', '--cached', '--force', '--', $path])->throw();
    }

    public function root(string $directory): string
    {
        return rtrim($this->run($directory, ['rev-parse', '--show-toplevel'])->throw()->output(), "\r\n");
    }

    /**
     * @return array{unstaged: array<string, string>, staged: array<string, string>}
     */
    private function status(string $directory): array
    {
        $output = $this->run($directory, ['status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames'])->throw()->output();
        $changes = [
            'unstaged' => [],
            'staged' => [],
        ];

        foreach (explode("\0", $output) as $entry) {
            if (strlen($entry) < 4) {
                continue;
            }

            $status = substr($entry, 0, 2);
            $path = substr($entry, 3);

            if ($status === '??') {
                $changes['unstaged'][$path] = '?';

                continue;
            }

            // Conflicts are unresolved working changes, not a staged snapshot.
            if (in_array($status, ['DD', 'AU', 'UD', 'UA', 'DU', 'AA', 'UU'], true)) {
                $changes['unstaged'][$path] = 'U';

                continue;
            }

            if ($status[0] !== ' ') {
                $changes['staged'][$path] = $status[0];
            }

            if ($status[1] !== ' ') {
                $changes['unstaged'][$path] = $status[1];
            }
        }

        return $changes;
    }

    /**
     * @return FileDiff
     */
    private function diff(string $directory, string $path, string $status, bool $staged): array
    {

        // Git lists untracked nested repositories as directories; do not preview their contents recursively.
        if ($status === '?' && str_ends_with($path, '/')) {
            $file = $path;
            $status = 'added';
            $patch = '';
            $additions = 0;
            $deletions = 0;

            return [
                'file' => $file,
                'status' => $status,
                'patch' => $patch,
                'additions' => $additions,
                'deletions' => $deletions,
            ];
        }

        $arguments = ['diff', '--no-color', '--no-ext-diff', '--no-textconv', '--no-renames', '--no-relative', '--numstat', '--patch', '--unified=2147483647'];

        if ($staged) {
            $arguments[] = '--cached';
        }

        if ($status === '?') {
            $arguments = [...$arguments, '--no-index', '--', '/dev/null', $path];
        }

        if ($status !== '?') {
            $arguments = [...$arguments, '--', $path];
        }

        $result = $this->run($directory, $arguments);
        $result->throwIf($result->failed() && ! ($status === '?' && $result->exitCode() === 1));
        $patch = $result->output();
        preg_match('/\A(\d+|-)\t(\d+|-)\t/', $patch, $counts);

        $file = $path;
        $status = match ($status) {
            'A', '?' => 'added',
            'D' => 'deleted',
            default => 'modified',
        };
        $additions = (int) ($counts[1] ?? 0);
        $deletions = (int) ($counts[2] ?? 0);

        return [
            'file' => $file,
            'status' => $status,
            'patch' => $patch,
            'additions' => $additions,
            'deletions' => $deletions,
        ];
    }

    /**
     * @param  list<string>  $arguments
     */
    private function run(string $directory, array $arguments): ProcessResult
    {

        // Literal pathspecs and argument arrays keep one filename from matching other files.
        return Process::path($directory)->timeout(15)->run(['git', '--no-pager', '--literal-pathspecs', '--no-optional-locks', ...$arguments]);
    }
}
