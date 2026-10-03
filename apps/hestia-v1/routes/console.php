<?php

use App\Helpers\IndexHelper;
use Illuminate\Support\Facades\Schedule;

if (app()->isProduction()) {
    Schedule::call(fn () => IndexHelper::pullData('youtube'))->everyFourHours();
    Schedule::call(fn () => IndexHelper::pullData('tiktok'))->everyFourHours();
    Schedule::call(fn () => IndexHelper::pullData('cosplay'))->everyFourHours();
    Schedule::call(fn () => IndexHelper::pullData('booru'))->everyFourHours();
} elseif (app()->environment('demo')) {
    Schedule::call(fn () => IndexHelper::pullData('youtube'))->daily();
    Schedule::call(fn () => IndexHelper::pullData('tiktok'))->daily();
}
