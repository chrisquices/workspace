<?php

$config = require __DIR__.'/laravel.neon.php';
$app = \Workspace\PHPStan\loadRules(\Workspace\PHPStan\ruleFiles('phpstan.laravel'));
$config['services'] = array_merge($config['services'], $app['services']);
$config['parameters']['tmpDir'] = \Workspace\PHPStan\ruleCacheDirectory().'/app';

return $config;
