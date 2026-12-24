<?php

namespace Workspace\PHPStan;

require_once dirname(__DIR__).'/support/rule-loader.php';

$config = loadRules(ruleFiles('phpstan.php'));
$config['parameters']['tmpDir'] = ruleCacheDirectory();

return $config;
