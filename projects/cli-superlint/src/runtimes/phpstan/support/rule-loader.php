<?php

namespace Workspace\PHPStan;

use PHPStan\Parser\Parser;
use PHPStan\Rules\Rule;
use ReflectionClass;
use ReflectionNamedType;

/** @return list<string> */
function ruleFiles(string $prefix): array
{
    if (!preg_match('/^[a-z0-9-]+\.[a-z0-9-]+$/D', $prefix)) {
        return [];
    }

    $files = glob(dirname(__DIR__).'/checks/'.$prefix.'.*.php');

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
    $services = array_values($services);

    return [
        'services' => $services,
    ];
}

function ruleCacheDirectory(): string
{
    // Each invocation has a private temporary directory.
    return sys_get_temp_dir().'/phpstan-cache';
}
