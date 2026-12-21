<?php

namespace Workspace\PHPStan;

require_once __DIR__.'/helpers/rule-loader.php';

$config = loadRules(ruleFiles('general.php'));
$config['parameters']['tmpDir'] = ruleCacheDirectory();

return $config;
