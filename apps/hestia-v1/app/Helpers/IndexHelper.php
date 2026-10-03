<?php

namespace App\Helpers;

use App\Events\IndexScrapeStatusUpdated;
use App\Events\IndexSectionItemCreated;
use App\Models\IndexSection;
use App\Models\IndexSectionItem;
use App\Models\User;
use App\Support\DirectorySupport;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Playwright\Playwright;

class IndexHelper
{
    public static function isIndexPullingData(): ?string
    {
        return Cache::get('index_pull_data_running');
    }

    public static function formatIndexSection($indexSection): array
    {
        $uid = $indexSection->uid;
        $name = $indexSection->name;
        $urls = $indexSection->urls ?? [];
        $bannedKeywords = $indexSection->banned_keywords ?? [];
        $prioritizedKeywords = $indexSection->prioritized_keywords ?? [];

        return [
            'uid' => $uid,
            'name' => $name,
            'urls' => $urls,
            'bannedKeywords' => $bannedKeywords,
            'prioritizedKeywords' => $prioritizedKeywords,
        ];
    }

    public static function formatIndexSectionItem($indexSectionItem): array
    {
        $uid = $indexSectionItem->uid;
        $title = $indexSectionItem->title;
        $url = $indexSectionItem->url;
        $thumbUrl = FileHelper::getThumbUrl($uid);
        $isFavorite = $indexSectionItem->is_favorite;
        $createdAt = $indexSectionItem->created_at?->toISOString() ?? '';
        $metadata = $indexSectionItem->metadata ?? [];

        return [
            'uid' => $uid,
            'title' => $title,
            'url' => $url,
            'thumbUrl' => $thumbUrl,
            'isFavorite' => $isFavorite,
            'createdAt' => $createdAt,
            'metadata' => $metadata,
        ];
    }

    public static function pullData(string $indexSectionUid): void
    {
        set_time_limit(0);

        Cache::put('index_pull_data_running', $indexSectionUid, now()->addHour());
        IndexScrapeStatusUpdated::dispatch($indexSectionUid);

        Log::info('=== Starting Data Pull ===');

        if ($indexSectionUid === 'youtube') {
            self::pullYouTube();
        }

        if ($indexSectionUid === 'tiktok') {
            self::pullTikTok();
        }

        if ($indexSectionUid === 'instagram') {
            //            self::pullInstagram();
        }

        if ($indexSectionUid === 'cosplay') {
            self::pullCosplay();
        }

        if ($indexSectionUid === 'booru') {
            self::pullBooru();
        }

        Cache::forget('index_pull_data_running');

        IndexScrapeStatusUpdated::dispatch('idle');

        Log::info('=== Finished Data Pull ===');
    }

    private static function pullYouTube()
    {
        $indexSection = IndexSection::where('uid', 'youtube')->firstOrFail();

        Log::info('[IndexHelper] Pulling YouTube');
        Log::info('[IndexHelper] URLs: '.implode(', ', $indexSection->urls));
        foreach ($indexSection->urls as $index => $entry) {
            Log::info("[IndexHelper] Processing {$entry}");
            if ($index > 0) {
                sleep(1);
            }

            $parts = explode('|', $entry, 2);
            Log::info('[IndexHelper] Parts: '.implode(', ', $parts));
            if (count($parts) !== 2) {
                continue;
            }

            Log::info("[IndexHelper] Processing {$parts[0]} ({$parts[1]})");
            [$label, $channelId] = $parts;
            $channelId = trim($channelId);
            $label = trim($label);

            $systemDirectories = DirectorySupport::getSystemDirectories();
            $thumbDir = $systemDirectories['THUMBS_DIR'];

            $avatarSlug = "{$label}|{$channelId}";
            $avatarPath = "{$thumbDir}/{$avatarSlug}";

            Log::info("[IndexHelper] Processing {$label} ({$channelId})");
            if (file_exists($avatarPath)) {
            } else {
                $avatarUrl = self::pullYouTubeChannelAvatar($channelId);

                if ($avatarUrl) {
                    try {
                        if (str_starts_with($avatarUrl, '//')) {
                            $avatarUrl = 'https:'.$avatarUrl;
                        }

                        file_put_contents($avatarPath, file_get_contents($avatarUrl));
                    } catch (\Throwable $e) {
                        Log::error("Failed to save avatar for {$label}: {$e->getMessage()}");
                    }
                } else {
                    Log::warning("Could not find avatar for {$label}");
                }
            }

            try {
                $rssUrl = "https://www.youtube.com/feeds/videos.xml?channel_id={$channelId}";

                $rawXml = file_get_contents($rssUrl);

                $xml = @simplexml_load_string($rawXml);

                if (! $xml) {
                    Log::error("Failed to parse RSS for {$label} ({$channelId})");

                    continue;
                }

                $entries = $xml->entry ?? [];

                foreach ($entries as $videoEntry) {
                    $yt = $videoEntry->children('yt', true);

                    $videoId = (string) $yt->videoId;
                    $title = (string) $videoEntry->title;
                    $fullUrl = (string) $videoEntry->link->attributes()['href'];
                    $thumbnail = "https://i.ytimg.com/vi/{$videoId}/hqdefault.jpg";
                    $published = (string) $videoEntry->published;
                    $isShort = str_contains($fullUrl, '/shorts/');

                    if ($isShort) {
                        continue;
                    }

                    if (! $videoId || ! $title || ! $fullUrl) {
                        continue;
                    }

                    self::processItem(
                        indexSectionUid: 'youtube',
                        url: $fullUrl,
                        title: $title,
                        imageUrl: $thumbnail,
                        metadata: [
                            'channelAvatar' => "/thumbs/{$avatarSlug}",
                            'channelName' => $label,
                            'publishedAt' => $published,
                        ],
                    );
                }

            } catch (\Throwable $e) {
                Log::error("Failed to scrape {$label} ({$channelId}): {$e->getMessage()}");
            }
        }
    }

    private static function pullTikTok()
    {
        $indexSection = IndexSection::where('uid', 'tiktok')->firstOrFail();

        foreach ($indexSection->urls as $index => $url) {
            if ($index > 0) {
                sleep(5);
            }

            try {
                $output = [];
                $cmd = sprintf(
                    '%s --dump-json --flat-playlist --playlist-end 24 %s 2>&1',
                    escapeshellarg(config('hestia.bins.yt_dlp')),
                    escapeshellarg($url)
                );
                exec($cmd, $output, $returnCode);

                $videos = array_filter(
                    array_map(fn ($line) => json_decode(trim($line), true), $output),
                    fn ($v) => is_array($v)
                );

                foreach ($videos as $video) {
                    $channelName = $video['channel'];
                    $fullUrl = $video['webpage_url'] ?? $video['url'] ?? null;
                    $title = $video['fulltitle'] ?? $video['title'] ?? '';

                    $thumbnails = $video['thumbnails'] ?? [];
                    $dynamicCover = collect($thumbnails)->first(fn ($t) => ($t['id'] ?? null) === 'dynamicCover');
                    $thumbnailUrl = $dynamicCover['url'] ?? null;

                    if (! $thumbnailUrl || ! $fullUrl || ! $title) {
                        continue;
                    }

                    self::processItem(
                        indexSectionUid: 'tiktok',
                        url: $fullUrl,
                        title: $title,
                        imageUrl: $thumbnailUrl,
                        metadata: [
                            'channelName' => $channelName,
                        ],
                    );
                }

            } catch (\Throwable $e) {
                Log::error("Failed to scrape {$url}: {$e->getMessage()}");
            }
        }
    }

    private static function pullInstagram(): void
    {
        $indexSection = IndexSection::where('uid', 'instagram')->firstOrFail();
        $thumbDir = DirectorySupport::getSystemDirectories()['THUMBS_DIR'];

        foreach ($indexSection->urls as $index => $url) {
            if ($index > 0) {
                sleep(5);
            }

            try {
                $channelName = trim(parse_url($url, PHP_URL_PATH), '/');

                Log::info("[Instagram] [{$channelName}] Launching browser");
                $browser = Playwright::chromium([
                    'headless' => false,
                    'args' => ['--no-sandbox'],
                    'viewport' => ['width' => 1920, 'height' => 1080],
                    'userAgent' => self::userAgent(),
                ]);

                $page = $browser->newPage();
                Log::info("[Instagram] [{$channelName}] Navigating to picuki.site");
                $page->goto('https://picuki.site/', ['waitUntil' => 'domcontentloaded']);

                Log::info("[Instagram] [{$channelName}] Waiting for search input");
                $page->waitForSelector('input.main-form__input', ['timeout' => 15000]);
                sleep(1);
                Log::info("[Instagram] [{$channelName}] Typing URL: {$url}");
                $page->type('input.main-form__input', $url);
                sleep(1);
                $pageCountBefore = count($browser->pages());
                Log::info("[Instagram] [{$channelName}] Pressing Enter (pages open: {$pageCountBefore})");
                $page->keyboard()->press('Enter');

                sleep(2);
                $newPages = array_slice($browser->pages(), $pageCountBefore);
                Log::info("[Instagram] [{$channelName}] Closing ".count($newPages).' new tab(s)');
                foreach ($newPages as $newPage) {
                    $newPage->close();
                }

                Log::info("[Instagram] [{$channelName}] Waiting up to 60s for results to load");
                $page->waitForSelector('.profile-media-list', ['timeout' => 60000]);
                Log::info("[Instagram] [{$channelName}] Results loaded");

                // Save channel avatar if not yet cached
                $avatarThumbPath = "{$thumbDir}/instagram|{$channelName}";
                if (! file_exists($avatarThumbPath)) {
                    Log::info("[Instagram] [{$channelName}] Saving avatar");
                    $avatarSrc = $page->evaluate("() => document.querySelector('.avatar__image')?.src");
                    if ($avatarSrc) {
                        $avatarData = @file_get_contents($avatarSrc);
                        if ($avatarData !== false) {
                            file_put_contents($avatarThumbPath, $avatarData);
                            Log::info("[Instagram] [{$channelName}] Avatar saved");
                        } else {
                            Log::warning("[Instagram] [{$channelName}] Failed to download avatar");
                        }
                    } else {
                        Log::warning("[Instagram] [{$channelName}] No avatar src found");
                    }
                } else {
                    Log::info("[Instagram] [{$channelName}] Avatar already cached, skipping");
                }

                Log::info("[Instagram] [{$channelName}] Scrolling for 10 seconds to load more posts");
                $scrollUntil = time() + 10;
                $scrollCount = 0;
                while (time() < $scrollUntil) {
                    $page->evaluate("() => document.querySelector('ul.profile-media-list li.profile-media-list__item:last-child')?.scrollIntoView()");
                    usleep(300000);
                    $scrollCount++;
                }
                Log::info("[Instagram] [{$channelName}] Scrolled {$scrollCount} times");

                Log::info("[Instagram] [{$channelName}] Waiting 3s for posts to render");
                sleep(3);

                Log::info("[Instagram] [{$channelName}] Collecting posts");
                $posts = $page->evaluate("() =>
                    Array.from(document.querySelectorAll('li.profile-media-list__item')).map(item => {
                        const img          = item.querySelector('.media-content__image');
                        const caption      = item.querySelector('.media-content__caption');
                        const downloadLink = item.querySelector('a.button__download');
                        const filename     = downloadLink
                            ? new URL(downloadLink.href).searchParams.get('filename')
                            : null;
                        return {
                            imageUrl: downloadLink?.href,
                            title:    caption?.textContent?.trim() || '',
                            filename: filename,
                        };
                    })
                ");

                $browser->close();
                Log::info("[Instagram] [{$channelName}] Browser closed");

                Log::info("[Instagram] [{$channelName}] Found ".count($posts).' posts');
                foreach ($posts as $post) {
                    if (empty($post['imageUrl']) || empty($post['filename'])) {
                        continue;
                    }

                    $mediaId = preg_replace('/\.[^.]+$/', '', $post['filename']);
                    $postUrl = "https://www.instagram.com/{$channelName}/{$mediaId}";
                    $title = $post['title'] ?: $channelName;

                    self::processItem(
                        indexSectionUid: 'instagram',
                        url: $postUrl,
                        title: $title,
                        imageUrl: $post['imageUrl'],
                        metadata: [
                            'channelName' => $channelName,
                            'channelAvatar' => "/thumbs/instagram|{$channelName}",
                        ],
                    );
                }

                Log::info("[IndexHelper] Instagram: processed {$channelName}");
            } catch (\Throwable $e) {
                Log::error("Failed to scrape {$url}: {$e->getMessage()}");
            }
        }
    }

    private static function pullCosplay(): void
    {
        // E Hentai
        $urls = [
            'https://e-hentai.org/?f_cats=959&advsearch=1&f_srdd=2',
        ];

        foreach ($urls as $url) {
            try {
                $browser = Playwright::chromium([
                    'headless' => true,
                    'args' => ['--no-sandbox'],
                    'viewport' => ['width' => 1920, 'height' => 1080],
                    'userAgent' => self::userAgent(),
                ]);

                $page = $browser->newPage();
                $page->goto($url, ['waitUntil' => 'domcontentloaded']);
                $page->waitForSelector('table.itg tr', ['timeout' => 15000]);

                // Hover rows to trigger lazy-loaded images
                foreach ($page->locator('table.itg tbody tr .gl3c')->all() as $row) {
                    $row->hover();
                    usleep(100000); // 100ms
                }

                $galleries = $page->evaluate("() => {
                    return Array.from(document.querySelectorAll('table.itg tbody tr'))
                        .filter(row => row.querySelector('.gl3c'))
                        .map(row => {
                            const link  = row.querySelector('.gl3c a');
                            const img   = row.querySelector('.glthumb img');
                            return {
                                url:      link?.getAttribute('href'),
                                title:    link?.querySelector('.glink')?.textContent?.trim() || '',
                                imageUrl: img?.getAttribute('src') || img?.getAttribute('data-src'),
                            };
                        });
                }");

                $browser->close();

                foreach ($galleries as $gallery) {
                    if (empty($gallery['url']) || empty($gallery['title']) || empty($gallery['imageUrl'])) {
                        continue;
                    }

                    if (str_starts_with($gallery['imageUrl'], 'data:image')) {
                        continue;
                    }

                    self::processItem(
                        indexSectionUid: 'cosplay',
                        url: $gallery['url'],
                        title: $gallery['title'],
                        imageUrl: $gallery['imageUrl'],
                    );
                }

            } catch (\Throwable $e) {
                Log::error("E-Hentai scrape failed for {$url}: {$e->getMessage()}");
            }
        }

        // Ososedki
        $urls = [
            'https://ososedki.com',
        ];

        foreach ($urls as $url) {
            try {
                $browser = Playwright::chromium([
                    'headless' => true,
                    'args' => ['--no-sandbox'],
                    'viewport' => ['width' => 1920, 'height' => 1080],
                    'userAgent' => self::userAgent(),
                ]);

                $page = $browser->newPage();
                $page->goto($url, ['waitUntil' => 'domcontentloaded']);
                $page->waitForSelector('#gallery .gallery-item', ['timeout' => 15000]);

                $galleries = $page->evaluate("() => {
                return Array.from(document.querySelectorAll('#gallery article.gallery-item'))
                    .map(article => {
                        const link  = article.querySelector('a.gallery-link');
                        const img   = article.querySelector('img.gallery-img');
                        const title = article.querySelector('h3');
                        return {
                            url:      link ? 'https://ososedki.com' + link.getAttribute('href') : null,
                            title:    title?.textContent?.trim() || '',
                            imageUrl: img?.getAttribute('src') ? 'https://ososedki.com' + img.getAttribute('src') : null,
                        };
                    });
            }");

                $browser->close();

                foreach ($galleries as $gallery) {
                    if (empty($gallery['url']) || empty($gallery['title']) || empty($gallery['imageUrl'])) {
                        continue;
                    }

                    self::processItem(
                        indexSectionUid: 'cosplay',
                        url: $gallery['url'],
                        title: $gallery['title'],
                        imageUrl: $gallery['imageUrl'],
                    );
                }

            } catch (\Throwable $e) {
                Log::error("Ososedki scrape failed for {$url}: {$e->getMessage()}");
            }
        }

        // Cosblay
        $urls = [
            'https://cosblay.com/',
        ];

        foreach ($urls as $url) {
            try {
                $browser = Playwright::chromium([
                    'headless' => true,
                    'args' => ['--no-sandbox'],
                    'viewport' => ['width' => 1920, 'height' => 1080],
                    'userAgent' => self::userAgent(),
                ]);

                $page = $browser->newPage();
                $page->goto($url, ['waitUntil' => 'domcontentloaded']);
                $page->waitForSelector('.generate-columns-container article.post', ['timeout' => 15000]);

                $galleries = $page->evaluate("() => {
                return Array.from(document.querySelectorAll('.generate-columns-container article.post'))
                    .map(article => {
                        const link  = article.querySelector('.post-image a');
                        const img   = article.querySelector('.post-image img');
                        const title = article.querySelector('.entry-title a');
                        return {
                            url:      link?.getAttribute('href'),
                            title:    title?.textContent?.trim() || '',
                            imageUrl: img?.getAttribute('src'),
                        };
                    });
            }");

                $browser->close();

                foreach ($galleries as $gallery) {
                    if (empty($gallery['url']) || empty($gallery['title']) || empty($gallery['imageUrl'])) {
                        continue;
                    }

                    self::processItem(
                        indexSectionUid: 'cosplay',
                        url: $gallery['url'],
                        title: $gallery['title'],
                        imageUrl: $gallery['imageUrl'],
                    );
                }

            } catch (\Throwable $e) {
                Log::error("Cosblay scrape failed for {$url}: {$e->getMessage()}");
            }
        }
    }

    private static function pullBooru(): void
    {
        $urls = IndexSection::where('uid', 'booru')->value('urls');

        foreach ($urls as $url) {
            try {
                $browser = Playwright::chromium([
                    'headless' => true,
                    'args' => ['--no-sandbox'],
                    'viewport' => ['width' => 1920, 'height' => 1080],
                    'userAgent' => self::userAgent(),
                ]);

                $page = $browser->newPage();
                $page->goto($url, ['waitUntil' => 'domcontentloaded']);
                $page->waitForSelector('.thumbnail-container article.thumbnail-preview', ['timeout' => 15000]);

                $posts = $page->evaluate("() => {
                    return Array.from(document.querySelectorAll('.thumbnail-container article.thumbnail-preview'))
                        .map(article => {
                            const link = article.querySelector('a');
                            const img  = article.querySelector('img');
                            return {
                                url:      link?.getAttribute('href'),
                                title:    img?.getAttribute('alt') || '',
                                imageUrl: img?.getAttribute('src'),
                            };
                        });
                }");

                $browser->close();

                Log::info('[Booru] Found '.count($posts).' posts');

                foreach ($posts as $post) {
                    if (empty($post['url']) || empty($post['title']) || empty($post['imageUrl'])) {
                        continue;
                    }

                    self::processItem(
                        indexSectionUid: 'booru',
                        url: $post['url'],
                        title: $post['title'],
                        imageUrl: $post['imageUrl'],
                    );
                }

            } catch (\Throwable $e) {
                Log::error("Booru scrape failed for {$url}: {$e->getMessage()}");
            }
        }
    }

    // Utilities
    private static function processItem(string $indexSectionUid, string $url, string $title, string $imageUrl, array $metadata = []): void
    {
        $user = User::first();

        Log::info("[IndexHelper] Processing {$url} for {$indexSectionUid}");
        if (IndexSectionItem::where('url', $url)->exists()) {
            return;
        }

        $bannedKeywords = $user->preference->index_banned_keywords ?? [];
        $isItemBanned = collect($bannedKeywords)->contains(
            fn ($kw) => str_contains(strtolower($title), strtolower($kw))
        );
        if ($isItemBanned) {
            return;
        }

        $favoriteKeywords = $user->preference->index_favorite_keywords ?? [];
        $isFavorite = collect($favoriteKeywords)->contains(
            fn ($kw) => str_contains(strtolower($title), strtolower($kw))
        );

        try {
            $imageResponse = Http::withHeaders(['User-Agent' => self::userAgent()])->get($imageUrl);

            $uid = (string) Str::ulid();
            $systemDirectories = DirectorySupport::getSystemDirectories();
            $thumbPath = "{$systemDirectories['THUMBS_DIR']}/{$uid}";
            FileHelper::generateImageThumbnail($imageResponse->body(), $thumbPath, 384);

            IndexSectionItem::create([
                'index_section_id' => IndexSection::where('uid', $indexSectionUid)->value('id'),
                'uid' => $uid,
                'title' => $title,
                'title_normalized' => IndexHelper::normalizeTitle($title),
                'url' => $url,
                'metadata' => $metadata,
                'is_favorite' => $isFavorite,
            ]);

            IndexSectionItemCreated::dispatch();

            sleep(1);

        } catch (\Throwable $e) {
            Log::error("Failed: {$title} - {$e->getMessage()}");
        }
    }

    private static function userAgent(): string
    {
        return 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    }

    private static function pullYouTubeChannelAvatar(string $channelId): ?string
    {
        try {
            $html = file_get_contents("https://www.youtube.com/channel/{$channelId}");

            if (! $html) {
                return null;
            }

            // Try img src on avatar element
            if (preg_match('/yt-spec-avatar-shape__image[^>]+src="([^"]+)"/', $html, $match)) {
                return $match[1];
            }

            // Try 88x88 avatar embedded in page JSON (two possible orderings)
            if (preg_match('/"width":88,"height":88[^}]*},\s*\{"url":"([^"]+)"/', $html, $match)) {
                return $match[1];
            }

            if (preg_match('/"url":"([^"]+)","width":88,"height":88/', $html, $match)) {
                return $match[1];
            }

            // Try yt3.googleusercontent.com URL in JSON
            if (preg_match('/"url":"(https:\/\/yt3\.googleusercontent\.com\/[^"]+)"/', $html, $match)) {
                return $match[1];
            }

            return null;
        } catch (\Throwable $e) {
            Log::error("Failed to scrape avatar for channel {$channelId}: {$e->getMessage()}");

            return null;
        }
    }

    public static function normalizeTitle(string $title): string
    {
        $result = preg_replace(
            ['/\s*-\s*/', '/\([^)]*\)/', '/\[[^\]]*\]/', '/\s+/'],
            [' ', '', '', ' '],
            $title
        );

        return strtolower(trim($result ?? $title));
    }
}
