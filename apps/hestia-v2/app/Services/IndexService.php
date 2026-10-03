<?php

namespace App\Services;

use App\Events\IndexItemCreated;
use App\Events\IndexScrapeStatusUpdated;
use App\Helpers\DirectoryHelper;
use App\Helpers\FileHelper;
use App\Helpers\IndexHelper;
use App\Models\Category;
use App\Models\IndexItem;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Playwright\Playwright;
use Throwable;

class IndexService
{
    public static function getIndexItems(string $categoryUid): array
    {
        $categoryId = CategoryService::getCategoryIdByUid($categoryUid);

        return IndexItem::query()
            ->where('category_id', $categoryId)
            ->where('is_archived', false)
            ->orderByDesc('is_favorite')
            ->orderBy('title')
            ->get()
            ->map(function ($indexItem) {
                return IndexHelper::formatIndexItem($indexItem);
            })
            ->values()
            ->toArray();
    }

    public static function archiveIndexItem(string $indexItemUid): array
    {
        try {
            IndexItem::query()
                ->where('uid', $indexItemUid)
                ->update([
                    'is_archived' => true,
                ]);

            return ['success' => true, 'message' => 'Index item archived successfully'];
        } catch (Throwable $exception) {
            Log::channel('index')->error('Index item archive failed', [
                'method' => 'archiveIndexItem()',
                'args' => compact('indexItemUid'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to archive index item'];
        }
    }

    public static function archiveAllIndexItems(string $categoryUid): array
    {
        try {
            $category = Category::where('uid', $categoryUid)->firstOrFail();

            IndexItem::query()
                ->where('category_id', $category->id)
                ->update([
                    'is_archived' => true,
                ]);

            return ['success' => true, 'message' => 'Index items archived successfully'];
        } catch (Throwable $exception) {
            Log::channel('index')->error('All index items archive failed', [
                'method' => 'archiveAllIndexItems()',
                'args' => compact('categoryUid'),
                'exception' => $exception,
            ]);

            return ['success' => false, 'message' => 'Failed to archive index items'];
        }
    }

    public static function getIndexSettings(): array
    {
        $settings = SettingService::getSettingsByGroup('index');

        return [
            'bannedKeywords' => $settings['banned_keywords'] ?? [],
            'favoriteKeywords' => $settings['favorite_keywords'] ?? [],
        ];
    }

    // Pull Data
    public static function pullData(string $categoryUid): void
    {
        set_time_limit(0);

        Cache::put('index_pull_data_running', $categoryUid, now()->addHour());

        IndexScrapeStatusUpdated::dispatch($categoryUid);

        Log::channel('index')->info('=== Starting Data Pull ===');

        try {
            if ($categoryUid === 'youtube') {
                self::pullYouTube();
            }

            if ($categoryUid === 'tiktok') {
                self::pullTikTok();
            }

            if ($categoryUid === 'instagramx') {
                self::pullInstagram();
            }

            if ($categoryUid === 'ehentai') {
                self::pullEHentai();
            }

            if ($categoryUid === 'ososedki') {
                self::pullOsosedki();
            }

            if ($categoryUid === 'cosbooru') {
                self::pullCosbooru();
            }

            if ($categoryUid === 'gelbooru') {
                self::pullGelbooru();
            }
        } finally {
            Cache::forget('index_pull_data_running');

            IndexScrapeStatusUpdated::dispatch('idle');

            Log::channel('index')->info('=== Finished Data Pull ===');
        }
    }

    private static function pullYouTube(): void
    {
        Log::channel('index')->info('Pulling YouTube');

        $category = Category::where('uid', 'youtube')->firstOrFail();

        foreach ($category->data['urls'] as $index => $entry) {
            if ($index > 0) {
                sleep(1);
            }

            $parts = explode('|', $entry, 2);
            if (count($parts) !== 2) {
                continue;
            }

            [$label, $channelId] = $parts;
            $channelId = trim($channelId);
            $label = trim($label);

            $systemDirectories = DirectoryHelper::getSystemDirectories();
            $thumbDir = $systemDirectories['THUMBS_DIR'];

            $avatarSlug = "$label|$channelId";
            $avatarPath = "$thumbDir/$avatarSlug";

            if (! file_exists($avatarPath)) {
                $avatarUrl = self::pullYouTubeChannelAvatar($channelId);

                if ($avatarUrl) {
                    try {
                        if (str_starts_with($avatarUrl, '//')) {
                            $avatarUrl = 'https:'.$avatarUrl;
                        }

                        file_put_contents($avatarPath, file_get_contents($avatarUrl));
                    } catch (Throwable $exception) {
                        Log::channel('index')->error('Failed to pull YouTube avatar', [
                            'method' => 'pullYouTube()',
                            'args' => compact('label', 'avatarUrl'),
                            'exception' => $exception,
                        ]);
                    }
                } else {
                    Log::channel('index')->warning('Could not find YouTube avatar', [
                        'method' => 'pullYouTube()',
                        'args' => compact('label'),
                    ]);
                }
            }

            try {
                $rssUrl = "https://www.youtube.com/feeds/videos.xml?channel_id=$channelId";

                $rawXml = file_get_contents($rssUrl);

                $xml = @simplexml_load_string($rawXml);

                if (! $xml) {
                    Log::channel('index')->error('Failed to pull YouTube RSS', [
                        'method' => 'pullYouTube()',
                        'args' => compact('label', 'channelId'),
                    ]);

                    continue;
                }

                $entries = $xml->entry ?? [];

                foreach ($entries as $videoEntry) {
                    $yt = $videoEntry->children('yt', true);

                    $videoId = (string) $yt->videoId;
                    $title = (string) $videoEntry->title;
                    $fullUrl = (string) $videoEntry->link->attributes()['href'];
                    $thumbnail = "https://i.ytimg.com/vi/$videoId/hqdefault.jpg";
                    $published = (string) $videoEntry->published;
                    $isShort = str_contains($fullUrl, '/shorts/');

                    if ($isShort) {
                        continue;
                    }

                    if (! $videoId || ! $title || ! $fullUrl) {
                        continue;
                    }

                    self::processItem(
                        categoryId: $category->id,
                        url: $fullUrl,
                        title: $title,
                        imageUrl: $thumbnail,
                        metadata: [
                            'channelAvatar' => "/thumbs/$avatarSlug",
                            'channelName' => $label,
                            'publishedAt' => $published,
                        ],
                    );
                }

            } catch (Throwable $exception) {
                Log::channel('index')->error('Failed to pull YouTube URL', [
                    'method' => 'pullYouTube()',
                    'exception' => $exception,
                ]);
            }
        }
    }

    private static function pullYouTubeChannelAvatar(string $channelId): ?string
    {
        try {
            $html = file_get_contents("https://www.youtube.com/channel/$channelId");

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
        } catch (Throwable $exception) {
            Log::channel('index')->error('Failed to pull YouTube channel avatar', [
                'method' => 'pullYouTubeChannelAvatar()',
                'args' => compact('channelId'),
                'exception' => $exception,
            ]);

            return null;
        }
    }

    private static function pullTikTok(): void
    {
        Log::channel('index')->info('Pulling TikTok');

        $category = Category::where('uid', 'tiktok')->firstOrFail();

        foreach ($category->data['urls'] as $index => $url) {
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
                exec($cmd, $output);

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
                        categoryId: $category->id,
                        url: $fullUrl,
                        title: $title,
                        imageUrl: $thumbnailUrl,
                        metadata: [
                            'channelName' => $channelName,
                        ],
                    );
                }

            } catch (Throwable $exception) {
                Log::channel('index')->error('Failed to pull TikTok URL', [
                    'method' => 'pullTikTok()',
                    'exception' => $exception,
                ]);
            }
        }
    }

    private static function pullInstagram(): void {}

    private static function pullEHentai(): void
    {
        Log::channel('index')->info('Pulling E-Hentai');

        $category = Category::where('uid', 'ehentai')->firstOrFail();

        foreach ($category->data['urls'] as $url) {
            try {
                $browser = Playwright::chromium([
                    'headless' => true,
                    'args' => ['--no-sandbox'],
                    'viewport' => ['width' => 1920, 'height' => 1080],
                    'userAgent' => IndexHelper::userAgent(),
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
                        categoryId: $category->id,
                        url: $gallery['url'],
                        title: $gallery['title'],
                        imageUrl: $gallery['imageUrl'],
                    );
                }

            } catch (Throwable $exception) {
                Log::channel('index')->error('Failed to pull E-Hentai URL', [
                    'method' => 'pullEHentai()',
                    'args' => compact('url'),
                    'exception' => $exception,
                ]);
            }
        }
    }

    private static function pullOsosedki(): void
    {
        Log::channel('index')->info('Pulling Ososedki');

        $category = Category::where('uid', 'ososedki')->firstOrFail();

        foreach ($category->data['urls'] as $url) {
            try {
                $browser = Playwright::chromium([
                    'headless' => true,
                    'args' => ['--no-sandbox'],
                    'viewport' => ['width' => 1920, 'height' => 1080],
                    'userAgent' => IndexHelper::userAgent(),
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
                        categoryId: $category->id,
                        url: $gallery['url'],
                        title: $gallery['title'],
                        imageUrl: $gallery['imageUrl'],
                    );
                }

            } catch (Throwable $exception) {
                Log::channel('index')->error('Failed to pull Ososedki URL', [
                    'method' => 'pullOsosedki()',
                    'args' => compact('url'),
                    'exception' => $exception,
                ]);
            }
        }
    }

    private static function pullCosbooru(): void
    {
        Log::channel('index')->info('Pulling Cosbooru');

        $category = Category::where('uid', 'cosbooru')->firstOrFail();

        foreach ($category->data['urls'] as $url) {
            try {
                $browser = Playwright::chromium([
                    'headless' => true,
                    'args' => ['--no-sandbox'],
                    'viewport' => ['width' => 1920, 'height' => 1080],
                    'userAgent' => IndexHelper::userAgent(),
                ]);

                $page = $browser->newPage();
                $page->goto($url, ['waitUntil' => 'domcontentloaded']);
                $page->waitForSelector('.posts-container article.post-preview', ['timeout' => 15000]);

                $baseUrl = parse_url($url, PHP_URL_SCHEME).'://'.parse_url($url, PHP_URL_HOST);

                $posts = $page->evaluate("() => {
                return Array.from(document.querySelectorAll('.posts-container article.post-preview'))
                    .map(article => {
                        const link = article.querySelector('a.post-preview-link');
                        const img  = article.querySelector('img.post-preview-image');
                        const href = link?.getAttribute('href') ?? '';
                        return {
                            url:      href,
                            title:    img?.getAttribute('title') || img?.getAttribute('alt') || '',
                            imageUrl: img?.getAttribute('src') ?? '',
                        };
                    });
            }");

                $browser->close();

                foreach ($posts as $post) {
                    if (empty($post['url']) || empty($post['imageUrl'])) {
                        continue;
                    }

                    // Resolve relative URLs
                    $postUrl = str_starts_with($post['url'], 'http') ? $post['url'] : $baseUrl.$post['url'];
                    $imageUrl = str_starts_with($post['imageUrl'], 'http') ? $post['imageUrl'] : $baseUrl.$post['imageUrl'];

                    self::processItem(
                        categoryId: $category->id,
                        url: $postUrl,
                        title: $post['title'],
                        imageUrl: $imageUrl,
                    );
                }

            } catch (Throwable $exception) {
                Log::channel('index')->error('Failed to pull Cosbooru URL', [
                    'method' => 'pullCosbooru()',
                    'args' => compact('url'),
                    'exception' => $exception,
                ]);
            }
        }
    }

    private static function pullGelbooru(): void
    {
        Log::channel('index')->info('Pulling Gelbooru');

        $category = Category::where('uid', 'gelbooru')->firstOrFail();

        foreach ($category->data['urls'] as $url) {
            try {
                $browser = Playwright::chromium([
                    'headless' => true,
                    'args' => ['--no-sandbox'],
                    'viewport' => ['width' => 1920, 'height' => 1080],
                    'userAgent' => IndexHelper::userAgent(),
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

                foreach ($posts as $post) {
                    if (empty($post['url']) || empty($post['title']) || empty($post['imageUrl'])) {
                        continue;
                    }

                    self::processItem(
                        categoryId: $category->id,
                        url: $post['url'],
                        title: $post['title'],
                        imageUrl: $post['imageUrl'],
                    );
                }

            } catch (Throwable $exception) {
                Log::channel('index')->error('Failed to pull Gelbooru URL', [
                    'method' => 'pullGelbooru()',
                    'args' => compact('url'),
                    'exception' => $exception,
                ]);
            }
        }
    }

    private static function processItem(int $categoryId, string $url, string $title, string $imageUrl, array $metadata = []): void
    {
        if (IndexItem::where('url', $url)->exists()) {
            return;
        }

        $indexSettings = SettingService::getSettingsByGroup('index');
        $bannedKeywords = $indexSettings['banned_keywords'] ?? [];
        $isItemBanned = collect($bannedKeywords)->contains(
            fn ($kw) => str_contains(strtolower($title), strtolower($kw))
        );
        if ($isItemBanned) {
            return;
        }

        $favoriteKeywords = $indexSettings['favorite_keywords'] ?? [];
        $isFavorite = collect($favoriteKeywords)->contains(
            fn ($kw) => str_contains(strtolower($title), strtolower($kw))
        );

        try {
            $imageResponse = Http::withHeaders(['User-Agent' => IndexHelper::userAgent()])->get($imageUrl);

            $uid = (string) Str::ulid();
            $systemDirectories = DirectoryHelper::getSystemDirectories();
            $thumbPath = "{$systemDirectories['THUMBS_DIR']}/$uid";
            FileHelper::generateImageThumbnail($imageResponse->body(), $thumbPath);

            IndexItem::create([
                'category_id' => $categoryId,
                'uid' => $uid,
                'title' => $title,
                'title_normalized' => IndexHelper::normalizeTitle($title),
                'url' => $url,
                'metadata' => $metadata,
                'is_favorite' => $isFavorite,
            ]);

            IndexItemCreated::dispatch();

            sleep(1);

        } catch (Throwable $exception) {
            Log::channel('index')->error('Failed to pull item', [
                'method' => 'processItem()',
                'args' => compact('url', 'title', 'imageUrl'),
                'exception' => $exception,
            ]);
        }
    }
}
