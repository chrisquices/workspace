<?php

use App\Services\IndexService;
use Illuminate\Support\Facades\Schedule;

if (app()->environment('production')) {
    Schedule::call(fn () => IndexService::pullData('youtube'))->everyFourHours()->description('Pull YouTube data');
    Schedule::call(fn () => IndexService::pullData('tiktok'))->everyFourHours()->description('Pull TikTok data');
    Schedule::call(fn () => IndexService::pullData('instagram'))->everyFourHours()->description('Pull Instagram data');
    Schedule::call(fn () => IndexService::pullData('ehentai'))->everyFourHours()->description('Pull Ehentai data');
    Schedule::call(fn () => IndexService::pullData('ososedki'))->everyFourHours()->description('Pull Ososedki data');
    Schedule::call(fn () => IndexService::pullData('cosbooru'))->everyFourHours()->description('Pull Cosbooru data');
    Schedule::call(fn () => IndexService::pullData('gelbooru'))->everyFourHours()->description('Pull Gelbooru data');
}

//if (app()->environment('demo')) {
    Schedule::call(fn () => IndexService::pullData('youtube'))->daily()->description('Pull YouTube data');
    Schedule::call(fn () => IndexService::pullData('tiktok'))->daily()->description('Pull TikTok data');
//}
