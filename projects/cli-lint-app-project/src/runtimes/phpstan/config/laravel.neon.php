<?php

require_once dirname(__DIR__).'/support/rule-loader.php';

$project = basename(getcwd());
$prefix = explode('-', $project, 2)[0];

$config = \Workspace\PHPStan\loadRules([
    dirname(__DIR__).'/support/file-node-index.php',
    dirname(__DIR__).'/support/laravel-types.php',
    dirname(__DIR__).'/support/pivot-fact-collector.php',
    dirname(__DIR__).'/support/resource-directory-collector.php',
    dirname(__DIR__).'/support/resource-directory-snapshot.php',
    dirname(__DIR__).'/support/route-analysis.php',
    dirname(__DIR__).'/support/service-response.php',
    ...\Workspace\PHPStan\ruleFiles($prefix.'.laravel'),
    ...\Workspace\PHPStan\ruleFiles($project.'.laravel'),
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

$config['parameters']['paths'] = [getcwd().'/bootstrap/app.php'];
foreach (['app', 'database', 'routes'] as $folder) {
    if (is_dir($folder)) {
        $config['parameters']['paths'][] = getcwd().'/'.$folder;
    }
}

return $config;
