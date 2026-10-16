<?php

require_once __DIR__.'/phpstan.neon.php';

return \Workspace\PHPStan\loadRules([
    __DIR__.'/helpers/routes',
    __DIR__.'/rules/laravel',
]);
