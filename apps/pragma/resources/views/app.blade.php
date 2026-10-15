<!DOCTYPE html>
<html data-theme="asteria" lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        {{-- Inline script to detect system dark mode preference and apply it immediately --}}
        <script>
            (function() {
                const appearance = '{{ $appearance ?? "system" }}';

                if (appearance === 'system') {
                    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

                    if (prefersDark) {
                        document.documentElement.classList.add('dark');
                    }
                }
            })();
        </script>

        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
        <link rel="manifest" href="/site.webmanifest">

        @fonts

        @vite(['resources/css/app.css', 'resources/js/app.ts', "resources/js/pages/{$page['component']}.vue"])
        <x-inertia::head>
            @if ($page['component'] === 'Home/Index')
                <title>{{ $page['props']['metadata']['title'] }} - {{ $page['props']['metadata']['siteName'] }}</title>
                <meta data-inertia="description" name="description" content="{{ $page['props']['metadata']['description'] }}">
                <meta data-inertia="robots" name="robots" content="index, follow">
                <link data-inertia="canonical" rel="canonical" href="{{ $page['props']['metadata']['url'] }}">

                <meta data-inertia="og:type" property="og:type" content="website">
                <meta data-inertia="og:site_name" property="og:site_name" content="{{ $page['props']['metadata']['siteName'] }}">
                <meta data-inertia="og:locale" property="og:locale" content="en_US">
                <meta data-inertia="og:title" property="og:title" content="{{ $page['props']['metadata']['title'] }} - {{ $page['props']['metadata']['siteName'] }}">
                <meta data-inertia="og:description" property="og:description" content="{{ $page['props']['metadata']['description'] }}">
                <meta data-inertia="og:url" property="og:url" content="{{ $page['props']['metadata']['url'] }}">
                <meta data-inertia="og:image" property="og:image" content="{{ $page['props']['metadata']['image'] }}">
                <meta data-inertia="og:image:type" property="og:image:type" content="image/png">
                <meta data-inertia="og:image:width" property="og:image:width" content="512">
                <meta data-inertia="og:image:height" property="og:image:height" content="512">
                <meta data-inertia="og:image:alt" property="og:image:alt" content="Pragma logo">

                <meta data-inertia="twitter:card" name="twitter:card" content="summary">
                <meta data-inertia="twitter:title" name="twitter:title" content="{{ $page['props']['metadata']['title'] }} - {{ $page['props']['metadata']['siteName'] }}">
                <meta data-inertia="twitter:description" name="twitter:description" content="{{ $page['props']['metadata']['description'] }}">
                <meta data-inertia="twitter:image" name="twitter:image" content="{{ $page['props']['metadata']['image'] }}">
                <meta data-inertia="twitter:image:alt" name="twitter:image:alt" content="Pragma logo">
            @else
                <title>{{ config('app.name', 'Pragma') }}</title>
            @endif
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
