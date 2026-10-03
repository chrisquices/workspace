<?php

use App\Helpers\FileHelper;

test('durations format as a clock without rounding up or wrapping after a day', function (float $seconds, string $formatted) {
    expect(FileHelper::formatDuration($seconds))->toBe($formatted);
})->with([
    [0, '00:00'],
    [0.2, '00:00'],
    [32.75, '00:32'],
    [59.999, '00:59'],
    [60, '01:00'],
    [3599.9, '59:59'],
    [3600, '1:00:00'],
    [3735, '1:02:15'],
    [90061.25, '25:01:01'],
]);
