<?php

require_once __DIR__.'/helpers/rule-loader.php';

$resourceHelpers = glob(__DIR__.'/helpers/resources/*.php') ?: [];
$routeHelpers = glob(__DIR__.'/helpers/routes/*.php') ?: [];
$config = \Workspace\PHPStan\loadRules([...$resourceHelpers, ...$routeHelpers, ...\Workspace\PHPStan\ruleFiles('consumer.laravel')]);

$config['services'][] = [
    'class' => \Workspace\PHPStan\Resources\ResourceDirectoryCollector::class,
    'tags' => ['phpstan.collector'],
];
$config['services'][] = [
    'class' => \Workspace\PHPStan\Resources\ResourceDirectorySnapshot::class,
    'tags' => ['phpstan.resultCacheValueExtension'],
];

return $config;
