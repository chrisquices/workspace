<?php

$ffmpeg = env('FFMPEG_PATH', resource_path('native/bin/macos-arm64/ffmpeg'));
$ffprobe = env('FFPROBE_PATH', resource_path('native/bin/macos-arm64/ffprobe'));
$tagger = env('MEDIA_TAGGER_PATH', resource_path('native/bin/macos-arm64/paragon-tagger'));

return [
    'ffmpeg' => $ffmpeg,
    'ffprobe' => $ffprobe,
    'tagger' => $tagger,
];
