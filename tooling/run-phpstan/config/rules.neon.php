<?php

namespace Workspace\PHPStan;

require_once dirname(__DIR__).'/helpers/rule-loader.php';

$config = loadRules([
    dirname(__DIR__).'/helpers/rule-file.php',
    ...ruleFiles('rules.phpstan'),
]);

// Check rule filenames independently of the project's framework and dependencies.
$config['parameters'] = [
    'customRulesetUsed' => true,
    'paths' => [dirname(__DIR__).'/rules'],
    'parallel' => ['maximumNumberOfProcesses' => 0],
    'tmpDir' => ruleCacheDirectory().'/rules',
];

return $config;
