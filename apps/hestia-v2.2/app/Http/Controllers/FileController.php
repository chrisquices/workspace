<?php

namespace App\Http\Controllers;

use App\Services\FileService;
use Symfony\Component\HttpFoundation\Response;

class FileController extends Controller
{
    public function info(string $uid): array
    {
        return FileService::getFileByUid($uid);
    }

    public function stream(string $uid): Response
    {
        return FileService::streamFile($uid);
    }

    public function download(string $uid): Response
    {
        return FileService::downloadFile($uid);
    }
}
