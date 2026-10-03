<?php

use App\Http\Resources\OpenCode\FileDiffResource;
use App\Services\GitService;
use Illuminate\Process\Exceptions\ProcessFailedException;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Process;
use Tests\TestCase;

uses(TestCase::class);

beforeEach(function () {
    Process::preventStrayProcesses();
});

test('partial staging returns distinct index and working copy previews', function () {
    Process::fake(function (PendingProcess $process) {
        $arguments = array_slice($process->command, 4);

        if ($arguments[0] === 'rev-parse') {
            return Process::result(output: '/projects/workspace');
        }

        if ($arguments[0] === 'status') {
            return Process::result(output: "MM src/shared.ts\0?? new file.ts\0D  removed.ts\0");
        }

        expect($process->path)->toBe('/projects/workspace');
        expect($arguments)->toContain('--no-ext-diff', '--no-textconv', '--no-renames', '--unified=2147483647');
        $path = $arguments[array_key_last($arguments)];

        if ($path === 'new file.ts') {
            expect(array_slice($arguments, -4))->toBe(['--no-index', '--', '/dev/null', 'new file.ts']);

            return Process::result(output: "1\t0\tnew file.ts\n@@ -0,0 +1 @@\n+new\n", exitCode: 1);
        }

        if ($path === 'removed.ts') {
            expect($arguments)->toContain('--cached');

            return Process::result(output: "0\t1\tremoved.ts\n@@ -1 +0,0 @@\n-removed\n");
        }

        $patch = in_array('--cached', $arguments, true)
            ? "1\t1\tsrc/shared.ts\n@@ -1 +1 @@\n-head\n+index\n"
            : "1\t1\tsrc/shared.ts\n@@ -1 +1 @@\n-index\n+working copy\n";

        return Process::result(output: $patch);
    });

    $changes = app(GitService::class)->changes('/projects/workspace/apps/escode');
    $unstaged = FileDiffResource::collection($changes['unstaged'])->resolve();
    $staged = FileDiffResource::collection($changes['staged'])->resolve();

    expect(array_column($unstaged, 'path'))->toBe(['src/shared.ts', 'new file.ts'])
        ->and(array_column($staged, 'path'))->toBe(['src/shared.ts', 'removed.ts'])
        ->and($unstaged[0]['before'])->toBe("index\n")
        ->and($unstaged[0]['after'])->toBe("working copy\n")
        ->and($staged[0]['before'])->toBe("head\n")
        ->and($staged[0]['after'])->toBe("index\n")
        ->and($unstaged[1]['status'])->toBe('added')
        ->and($unstaged[1]['before'])->toBe('')
        ->and($unstaged[1]['additions'])->toBe(1)
        ->and($staged[1]['status'])->toBe('deleted')
        ->and($staged[1]['after'])->toBe('')
        ->and($staged[1]['deletions'])->toBe(1);
});

test('staging treats a changed filename literally and targets only that file', function (string $status, string $path) {
    Process::fake(function (PendingProcess $process) use ($status, $path) {
        $arguments = array_slice($process->command, 4);

        return match ($arguments[0]) {
            'rev-parse' => Process::result(output: '/projects/workspace'),
            'status' => Process::result(output: $status.' '.$path."\0"),
            'add' => Process::result(),
        };
    });

    app(GitService::class)->stageFile('/projects/workspace/apps/escode', $path);

    Process::assertRan(fn (PendingProcess $process) => $process->path === '/projects/workspace'
        && $process->command === ['git', '--no-pager', '--literal-pathspecs', '--no-optional-locks', 'add', '--', $path]);
    Process::assertRanTimes(fn () => true, 3);
})->with([
    'modified' => [' M', 'src/file.ts'],
    'deleted' => [' D', 'src/deleted.ts'],
    'untracked' => ['??', 'new file.ts'],
    'wildcards and quotes' => [' M', "src/[draft] 'file' *.ts"],
    'pathspec-like name' => ['??', ':all'],
    'option-like name' => ['??', '--all'],
    'whitespace' => ['??', " file\nname.ts "],
]);

test('unstaging only changes the index, including before the first commit', function (bool $hasHead) {
    Process::fake(function (PendingProcess $process) use ($hasHead) {
        $arguments = array_slice($process->command, 4);

        if ($arguments === ['rev-parse', '--show-toplevel']) {
            return Process::result(output: '/projects/workspace');
        }

        return match ($arguments[0]) {
            'status' => Process::result(output: "AM file.ts\0"),
            'rev-parse' => Process::result(exitCode: $hasHead ? 0 : 1),
            'restore', 'rm' => Process::result(),
        };
    });

    app(GitService::class)->unstageFile('/projects/workspace', 'file.ts');

    $expected = $hasHead ? ['restore', '--staged', '--', 'file.ts'] : ['rm', '--cached', '--force', '--', 'file.ts'];
    Process::assertRan(fn (PendingProcess $process) => $process->path === '/projects/workspace'
        && $process->command === ['git', '--no-pager', '--literal-pathspecs', '--no-optional-locks', ...$expected]);
    Process::assertRanTimes(fn () => true, 4);
})->with([true, false]);

test('a path outside the selected change list cannot mutate the index', function (string $method, string $path) {
    Process::fake(function (PendingProcess $process) {
        $arguments = array_slice($process->command, 4);

        return match ($arguments[0]) {
            'rev-parse' => Process::result(output: '/projects/workspace'),
            'status' => Process::result(output: " M src/file.ts\0M  staged.ts\0"),
        };
    });

    expect(fn () => app(GitService::class)->{$method}('/projects/workspace', $path))->toThrow(InvalidArgumentException::class);
    Process::assertRanTimes(fn () => true, 2);
})->with([
    'parent path' => ['stageFile', '../other/file.ts'],
    'absolute path' => ['stageFile', '/projects/other/file.ts'],
    'directory' => ['stageFile', 'src'],
    'wildcard' => ['stageFile', '*'],
    'clean or disappeared file' => ['stageFile', 'clean.ts'],
    'already staged' => ['stageFile', 'staged.ts'],
    'not staged' => ['unstageFile', 'src/file.ts'],
]);

test('unmerged files appear only in the unstaged list', function (string $status) {
    Process::fake(function (PendingProcess $process) use ($status) {
        $arguments = array_slice($process->command, 4);

        return match ($arguments[0]) {
            'rev-parse' => Process::result(output: '/projects/workspace'),
            'status' => Process::result(output: $status." conflict.ts\0"),
            'diff' => Process::result(output: '* Unmerged path conflict.ts'),
        };
    });

    $changes = app(GitService::class)->changes('/projects/workspace');

    expect(array_column($changes['unstaged'], 'file'))->toBe(['conflict.ts'])
        ->and($changes['staged'])->toBe([]);
})->with(['DD', 'AU', 'UD', 'UA', 'DU', 'AA', 'UU']);

test('Git failures are not treated as successful staging', function () {
    Process::fake(function (PendingProcess $process) {
        $arguments = array_slice($process->command, 4);

        return match ($arguments[0]) {
            'rev-parse' => Process::result(output: '/projects/workspace'),
            'status' => Process::result(output: " M file.ts\0"),
            'add' => Process::result(exitCode: 128, errorOutput: 'index is locked'),
        };
    });

    expect(fn () => app(GitService::class)->stageFile('/projects/workspace', 'file.ts'))->toThrow(ProcessFailedException::class);
});

test('an untracked nested repository is listed without recursively reading its files', function () {
    Process::fake(function (PendingProcess $process) {
        $arguments = array_slice($process->command, 4);

        return match ($arguments[0]) {
            'rev-parse' => Process::result(output: '/projects/workspace'),
            'status' => Process::result(output: "?? nested/\0"),
        };
    });

    $changes = app(GitService::class)->changes('/projects/workspace');
    $files = FileDiffResource::collection($changes['unstaged'])->resolve();

    expect($files[0]['path'])->toBe('nested/')
        ->and($files[0]['before'])->toBeNull()
        ->and($files[0]['after'])->toBeNull()
        ->and($changes['staged'])->toBe([]);
    Process::assertRanTimes(fn () => true, 2);
});
