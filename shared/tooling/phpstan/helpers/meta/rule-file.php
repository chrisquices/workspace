<?php

namespace Workspace\PHPStan\Meta;

use PHPStan\Analyser\Scope;

trait RuleFile
{
    private function relativeRulePath(Scope $scope): ?string
    {
        $directory = str_replace('\\', '/', dirname(__DIR__, 2)).'/rules/';
        $file = str_replace('\\', '/', realpath($scope->getFile()) ?: $scope->getFile());

        return str_starts_with($file, $directory) && str_ends_with($file, '.php')
            ? substr($file, strlen($directory))
            : null;
    }
}
