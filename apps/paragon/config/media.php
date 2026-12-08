<?php

return [
    'ffmpeg' => env('FFMPEG_PATH', 'ffmpeg'),
    'ffprobe' => env('FFPROBE_PATH', 'ffprobe'),
    'tagger' => env('MEDIA_TAGGER_PATH', storage_path('app/private/models/bin/paragon-tagger')),
];
