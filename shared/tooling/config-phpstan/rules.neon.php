<?php

namespace Workspace\PHPStan;

require_once __DIR__.'/helpers/rule-loader.php';

$config = loadRules([__DIR__.'/helpers/meta/rule-file.php', ...ruleFiles('rules.phpstan')]);
$config['parameters']['tmpDir'] = ruleCacheDirectory().'/rules';

return $config;
