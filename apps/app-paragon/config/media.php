<?php

$contents = config('app.bundle_contents');
$ffmpeg = env('FFMPEG_PATH', $contents ? $contents.'/Binaries/ffmpeg/ffmpeg' : 'ffmpeg');
$ffprobe = env('FFPROBE_PATH', $contents ? $contents.'/Binaries/ffmpeg/ffprobe' : 'ffprobe');
$tagger = env('MEDIA_TAGGER_PATH', resource_path('native/bin/macos-arm64/tagger'));

return [
    'ffmpeg' => $ffmpeg,
    'ffprobe' => $ffprobe,
    'tagger' => $tagger,
];
