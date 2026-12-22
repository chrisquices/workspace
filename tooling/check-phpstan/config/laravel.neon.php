<?php

require_once dirname(__DIR__).'/helpers/rule-loader.php';

$config = \Workspace\PHPStan\loadRules([
    dirname(__DIR__).'/helpers/file-node-index.php',
    dirname(__DIR__).'/helpers/laravel-types.php',
    dirname(__DIR__).'/helpers/pivot-fact-collector.php',
    dirname(__DIR__).'/helpers/resource-directory-collector.php',
    dirname(__DIR__).'/helpers/resource-directory-snapshot.php',
    dirname(__DIR__).'/helpers/route-analysis.php',
    dirname(__DIR__).'/helpers/service-response.php',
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
