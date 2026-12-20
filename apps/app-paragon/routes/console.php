<?php

use Illuminate\Encryption\Encrypter;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Env;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('key:ensure', function (): void {
    if (filled(config('app.key'))) {
        return;
    }

    $connection = DB::connection();
    if ($connection->getDriverName() === 'sqlite' && is_file($connection->getDatabaseName())) {
        $this->fail('An SQLite database already exists. Restore the original APP_KEY before running setup.');
    }

    $key = Encrypter::generateKey(config('app.cipher'));
    Env::writeVariable('APP_KEY', 'base64:'.base64_encode($key), app()->environmentFilePath());
})->purpose('Generate the application key only when missing');
