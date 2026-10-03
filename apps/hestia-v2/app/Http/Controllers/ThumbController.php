<?php

namespace App\Http\Controllers;

use App\Helpers\FileHelper;
use Illuminate\Support\Facades\Log;

class ThumbController extends Controller
{
    public function show(string $uid)
    {
        $thumbPath = FileHelper::getThumbPath($uid);

        if (! $thumbPath) {
            Log::error('[thumb] Thumbnail not found: '.$uid);
            abort(404, 'Thumbnail not found');
        }

        return response(file_get_contents($thumbPath), 200, [
            'Content-Type' => 'image/webp',
            'Cache-Control' => 'no-cache, no-store, must-revalidate',
            'Pragma' => 'no-cache',
            'Expires' => '0',
        ]);
    }
}
