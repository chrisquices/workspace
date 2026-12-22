<?php

namespace Workspace\PHPStan\Resources;

use DirectoryIterator;
use PHPStan\Analyser\ResultCache\ResultCacheValueExtension;

class ResourceDirectorySnapshot implements ResultCacheValueExtension
{
    public function getValue(string $key): string
    {
        if (! is_dir($key)) {
            return 'missing';
        }

        $entries = [];

        foreach (new DirectoryIterator($key) as $entry) {
            if ($entry->isDot()) {
                continue;
            }

            $type = $entry->isLink() ? 'link' : ($entry->isDir() ? 'directory' : 'other');
            $entries[] = [$entry->getFilename(), $type];
        }

        sort($entries);

        return hash('sha256', serialize($entries));
    }

    public function keyToResultCache(string $key): string
    {
        return $key;
    }

    public function keyFromResultCache(string $storedKey): string
    {
        return $storedKey;
    }
}
