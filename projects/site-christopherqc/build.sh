#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

source_dir="$PWD/src"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

(
    cd "$work"
    npm install --no-save --no-package-lock --ignore-scripts --no-audit --no-fund --prefer-offline \
        alpinejs@3.17.6 tailwindcss@3.4.17 postcss@8.5.6 cheerio@1.1.2 html-minifier-terser@7.2.0

    node --input-type=module - "$source_dir" <<'NODE'
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { load } from 'cheerio';
import { minify } from 'html-minifier-terser';
import postcss from 'postcss';
import tailwind from 'tailwindcss';

const src = realpathSync(process.argv[2]);
function read(path, encoding = 'utf8') {
    const file = realpathSync(resolve(src, path.split(/[?#]/)[0]));
    if (!file.startsWith(src + sep)) throw new Error(`Outside src: ${path}`);
    return readFileSync(file, encoding);
}

const types = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.png': 'png', '.webp': 'webp', '.svg': 'svg+xml', '.gif': 'gif' };
function image(path) {
    const type = types[extname(path.split(/[?#]/)[0]).toLowerCase()];
    if (!type) throw new Error(`Unsupported image: ${path}`);
    return `data:image/${type};base64,${read(path, 'base64')}`;
}

const $ = load(read('index.html'));
// The original texture URL returns 404. Keep the gradient underneath it.
$('[class]').removeClass("bg-[url('https://www.transparenttextures.com/patterns/noise.png')]");

const css = await postcss([tailwind({ content: [{ raw: $.html(), extension: 'html' }] })])
    .process('@tailwind base; @tailwind components; @tailwind utilities;', { from: undefined });
$('script[src="https://cdn.tailwindcss.com"]').replaceWith($('<style>').text(css.css));
$('link[rel="stylesheet"]').each((_, link) => {
    $(link).replaceWith($('<style>').text(read($(link).attr('href'))));
});

for (const [selector, attribute] of [['img[src]', 'src'], ['meta[property="og:image"], meta[name="twitter:image"]', 'content']]) {
    $(selector).each((_, el) => $(el).attr(attribute, image($(el).attr(attribute))));
}

// Only embed fields referenced by active Alpine bindings such as :src="project.image".
const imageFields = new Set($('img').map((_, img) => $(img).attr(':src')?.split('.').pop()).get());
function embedData(_, path) {
    const data = JSON.parse(read(path), (key, value) => {
        if (typeof value !== 'string' || !/^(?:\.\/)?img\//.test(value)) return value;
        return imageFields.has(key) ? image(value) : undefined;
    });
    const body = JSON.stringify(JSON.stringify(data)).replaceAll('<', '\\u003c');
    return `new Response(${body})`;
}

const alpine = $('script[src*="/npm/alpinejs@"]');
alpine.remove();
$('script[src]').each((_, script) => {
    const tag = $(script);
    const code = read(tag.attr('src'));
    tag.removeAttr('src').text(code);
});
// Inline scripts ignore defer. Start Alpine after the portfolio is defined.
$('body').append($('<script>').text(readFileSync('node_modules/alpinejs/dist/cdn.min.js', 'utf8')));

const html = await minify($.html(), {
    caseSensitive: true,
    collapseWhitespace: true,
    removeComments: true,
    minifyCSS: true,
    minifyJS: true,
});
// Resolve JSON only after minification has removed commented-out requests.
const output = html.replace(/\bfetch\(\s*['"]([^'"]+\.json(?:\?[^'"]*)?)['"]\s*\)/g, embedData);
writeFileSync('index.html', output);
NODE
)

mkdir -p dist
mv -f "$work/index.html" dist/index.html
echo "Built dist/index.html"
