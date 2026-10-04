<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Process\FakeProcessResult;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Process;
use Tests\TestCase;

/*
|--------------------------------------------------------------------------
| Test Case
|--------------------------------------------------------------------------
|
| The closure you provide to your test functions is always bound to a specific PHPUnit test
| case class. By default, that class is "PHPUnit\Framework\TestCase". Of course, you may
| need to change it using the "pest()" function to bind different classes or traits.
|
*/

pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->in('Feature');

/*
|--------------------------------------------------------------------------
| Expectations
|--------------------------------------------------------------------------
|
| When you're writing tests, you often need to check that values meet certain conditions. The
| "expect()" function gives you access to a set of "expectations" methods that you can use
| to assert different things. Of course, you may extend the Expectation API at any time.
|
*/

expect()->extend('toBeOne', function () {
    return $this->toBe(1);
});

/*
|--------------------------------------------------------------------------
| Functions
|--------------------------------------------------------------------------
|
| While Pest is very powerful out-of-the-box, you may have some testing code specific to your
| project that you don't want to repeat in every file. Here you can also expose helpers as
| global functions to help you to reduce the number of lines of code in your test files.
|
*/

function something()
{

    // ..
}

/**
 * @return array{arguments: list<string>, outputPath: string}
 */
function openCodeCommand(PendingProcess $process): array
{
    expect($process->command)->toBeString();
    $pattern = <<<'REGEX'
/'((?:[^']|'\\'')*)'/
REGEX;
    preg_match_all($pattern, $process->command, $matches);
    $arguments = array_map(function (string $argument): string {
        return str_replace("'\\''", "'", $argument);
    }, $matches[1]);
    $outputPath = array_pop($arguments);

    expect($outputPath)->toBeString();
    expect($process->command)->toBe(implode(' ', array_map('escapeshellarg', $arguments)).' > '.escapeshellarg($outputPath));
    expect($arguments[1] ?? null)->toBe('api');

    return [
        'arguments' => $arguments,
        'outputPath' => $outputPath,
    ];
}

/**
 * @return list<string>
 */
function openCodeArguments(PendingProcess $process): array
{
    return openCodeCommand($process)['arguments'];
}

function fakeOpenCode(Closure $response): void
{
    Process::preventStrayProcesses();
    Process::fake(function (PendingProcess $process) use ($response): FakeProcessResult {
        $command = openCodeCommand($process);
        $result = $response($command['arguments']);

        expect($command['outputPath'])->toBeFile();
        expect(realpath(dirname($command['outputPath'])))->toBe(realpath(sys_get_temp_dir()));
        file_put_contents($command['outputPath'], $result->output());

        return $result;
    });
}
