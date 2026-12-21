<?php

require_once __DIR__.'/helpers/rule-loader.php';

$config = \Workspace\PHPStan\loadRules([
    __DIR__.'/helpers/file-node-index.php',
    __DIR__.'/helpers/pivot-fact-collector.php',
    __DIR__.'/helpers/resource-directory-collector.php',
    __DIR__.'/helpers/resource-directory-snapshot.php',
    __DIR__.'/helpers/route-analysis.php',
    ...\Workspace\PHPStan\ruleFiles('consumer.laravel'),
]);

$config['services'][] = [
    'class' => \Workspace\PHPStan\Pivots\PivotFactCollector::class,
    'tags' => ['phpstan.collector'],
];

$config['services'][] = [
    'class' => \Workspace\PHPStan\Resources\ResourceDirectoryCollector::class,
    'tags' => ['phpstan.collector'],
];
$config['services'][] = [
    'class' => \Workspace\PHPStan\Resources\ResourceDirectorySnapshot::class,
    'tags' => ['phpstan.resultCacheValueExtension'],
];

return $config;
