<?php

namespace Workspace\PHPStan;

use FilesystemIterator;
use PHPStan\Parser\Parser;
use PHPStan\Rules\Rule;
use ReflectionClass;
use ReflectionNamedType;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

$validator = dirname(__DIR__, 4).'/tooling/run-lint.py';
exec('python3 '.escapeshellarg($validator).' 2>&1', $output, $status);
if ($status !== 0) {
    throw new \RuntimeException(implode(PHP_EOL, $output));
}

/** @return list<string> */
function ruleFiles(string $prefix): array
{
    $files = glob(dirname(__DIR__).'/rules/'.$prefix.'.*.php');

    if ($files === false) {
        throw new \RuntimeException('Unable to list PHPStan rule files.');
    }

    return $files;
}

/**
 * @param list<string> $paths
 * @return array{services: list<array<string, mixed>>}
 */
function loadRules(array $paths): array
{
    $files = array_fill_keys($paths, true);
    ksort($files);

    foreach (array_keys($files) as $file) {
        require_once $file;
    }

    $services = [];

    foreach (get_declared_classes() as $class) {
        $reflection = new ReflectionClass($class);

        if (! isset($files[$reflection->getFileName()]) || ! $reflection->isInstantiable() || ! $reflection->implementsInterface(Rule::class)) {
            continue;
        }

        $service = [
            'class' => $class,
            'tags' => ['phpstan.rules.rule'],
        ];

        foreach ($reflection->getConstructor()?->getParameters() ?? [] as $parameter) {
            $type = $parameter->getType();

            if ($type instanceof ReflectionNamedType && $type->getName() === Parser::class) {
                $service['arguments'][$parameter->getName()] = '@defaultAnalysisParser';
            }
        }

        $services[$class] = $service;
    }

    ksort($services);

    return [
        'services' => array_values($services),
    ];
}

function ruleCacheDirectory(): string
{
    $toolingDirectory = dirname(__DIR__);
    $projectDirectory = getcwd();

    if ($projectDirectory === false) {
        throw new \RuntimeException('Unable to determine the project directory.');
    }

    $cacheFiles = [];
    $iterator = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($toolingDirectory, FilesystemIterator::SKIP_DOTS));

    foreach ($iterator as $file) {
        if ($file->isFile() && in_array($file->getExtension(), ['php', 'neon'], true)) {
            $cacheFiles[] = $file->getPathname();
        }
    }

    sort($cacheFiles);

    // Added or removed rule files must rebuild PHPStan's cached service container.
    return sys_get_temp_dir().'/workspace-phpstan/'.hash('sha256', $toolingDirectory."\0".$projectDirectory."\0".implode("\0", $cacheFiles));
}
