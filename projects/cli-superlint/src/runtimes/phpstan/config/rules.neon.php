<?php

namespace Workspace\PHPStan;

require_once dirname(__DIR__).'/support/rule-loader.php';

$config = loadRules([
    dirname(__DIR__).'/support/rule-file.php',
    ...ruleFiles('phpstan.phpstan'),
]);

// Check rule filenames independently of the project's framework and dependencies.
$config['parameters'] = [
    'customRulesetUsed' => true,
    'paths' => [dirname(__DIR__).'/checks'],
    'parallel' => ['maximumNumberOfProcesses' => 0],
    'tmpDir' => ruleCacheDirectory().'/checks',
];

return $config;
