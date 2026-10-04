<?php

use App\Services\EditorService;
use Illuminate\Process\Exceptions\ProcessFailedException;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Process;
use Tests\TestCase;

uses(TestCase::class);

beforeEach(function () {
    Process::preventStrayProcesses();
    $this->editorFixture = sys_get_temp_dir().'/escode-editor-'.bin2hex(random_bytes(8));
    mkdir($this->editorFixture);
    mkdir($this->editorFixture.'/project with spaces');
    $this->project = realpath($this->editorFixture.'/project with spaces');
    $this->filename = "draft's [1]; echo example.php";
    file_put_contents($this->project.'/'.$this->filename, '<?php');
    file_put_contents($this->editorFixture.'/outside.php', '<?php');
    symlink($this->editorFixture.'/outside.php', $this->project.'/outside-link.php');
});

afterEach(function () {
    unlink($this->project.'/outside-link.php');
    unlink($this->project.'/'.$this->filename);
    unlink($this->editorFixture.'/outside.php');
    rmdir($this->project);
    rmdir($this->editorFixture);
});

test('each editor receives the project and exact file as separate arguments', function (string $editor, string $application, string $binary) {
    Process::fake();

    app(EditorService::class)->open($editor, $this->project, $this->filename);

    Process::assertRan(function (PendingProcess $process) use ($application, $binary) {
        $prefix = PHP_OS_FAMILY === 'Darwin' ? ['/usr/bin/open', '-na', $application, '--args'] : [$binary];

        return $process->path === $this->project
            && $process->command === [...$prefix, $this->project, $this->project.'/'.$this->filename];
    });
})->with([['phpstorm', 'PhpStorm', 'phpstorm'], ['vscode', 'Visual Studio Code', 'code'], ['cursor', 'Cursor', 'cursor']]);

test('missing files and paths outside the project never launch an editor', function (string $path) {
    Process::fake();

    expect(fn () => app(EditorService::class)->open('vscode', $this->project, $path))
        ->toThrow(InvalidArgumentException::class);

    Process::assertNothingRan();
})->with(['deleted.php', '../outside.php', 'outside-link.php', '.', "bad\0name.php"]);

test('a missing editor application reports a launch failure', function () {
    Process::fake([
        '*' => Process::result(errorOutput: 'Application not found', exitCode: 1),
    ]);

    expect(fn () => app(EditorService::class)->open('phpstorm', $this->project, $this->filename))
        ->toThrow(ProcessFailedException::class);
});
