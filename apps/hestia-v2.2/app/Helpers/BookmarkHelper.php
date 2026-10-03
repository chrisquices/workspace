<?php

namespace App\Helpers;

use App\Models\Bookmark;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class BookmarkHelper
{
    public static function formatBookmark(Bookmark $bookmark): array
    {
        $uid = $bookmark->uid;
        $title = $bookmark->title;
        $url = $bookmark->url;
        $favicon = $bookmark->favicon;

        return [
            'uid' => $uid,
            'title' => $title,
            'url' => $url,
            'favicon' => $favicon,
        ];
    }

    public static function getUrlMetadata(string $url): array
    {
        try {
            $response = Http::timeout(10)
                ->withHeaders(['User-Agent' => 'Mozilla/5.0 (compatible; HestiaBot/1.0)'])
                ->get($url);

            if (! $response->successful()) {
                return ['title' => null, 'faviconBase64' => null];
            }

            $html = $response->body();
            $title = null;
            $faviconBase64 = null;

            // Extract <title>
            if (preg_match('/<title[^>]*>(.*?)<\/title>/si', $html, $matches)) {
                $title = trim(html_entity_decode(strip_tags($matches[1])));
            }

            // Extract favicon href
            $faviconUrl = null;

            if (preg_match('/<link[^>]+rel=["\'](?:shortcut )?icon["\'][^>]+href=["\']([^"\']+)["\'][^>]*>/i', $html, $m)) {
                $faviconUrl = $m[1];
            } elseif (preg_match('/<link[^>]+href=["\']([^"\']+)["\'][^>]+rel=["\'](?:shortcut )?icon["\'][^>]*>/i', $html, $m)) {
                $faviconUrl = $m[1];
            }

            if ($faviconUrl) {
                // Resolve relative URLs
                if (! str_starts_with($faviconUrl, 'http')) {
                    $parsed = parse_url($url);
                    $base = $parsed['scheme'].'://'.$parsed['host'];
                    $faviconUrl = $base.'/'.ltrim($faviconUrl, '/');
                }

                $faviconResponse = Http::timeout(5)->get($faviconUrl);

                if ($faviconResponse->successful()) {
                    $mime = $faviconResponse->header('Content-Type') ?? 'image/x-icon';
                    $mime = explode(';', $mime)[0];
                    $faviconBase64 = 'data:'.$mime.';base64,'.base64_encode($faviconResponse->body());
                }
            }

            return ['title' => $title, 'faviconBase64' => $faviconBase64];
        } catch (Throwable $exception) {
            Log::channel('bookmarks')->error('URL metadata fetch failed', [
                'method' => 'getUrlMetadata()',
                'args' => compact('url'),
                'exception' => $exception,
            ]);

            return ['title' => null, 'faviconBase64' => null];
        }
    }
}
