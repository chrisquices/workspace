#!/bin/bash
set -euo pipefail
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
cd "$(dirname "$0")"
cache="$HOME/Library/Caches/cli-lint-app-project"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
bundle="$work/bundle"
mkdir -p "$cache" "$bundle" dist
fetch() {
    local target="$cache/$1"
    if [[ ! -f "$target" ]] || ! echo "$2  $target" | shasum -a 256 -c - >/dev/null 2>&1; then
        curl --proto '=https' --proto-redir '=https' -fsSL --retry 3 "$3" -o "$work/$1"
        echo "$2  $work/$1" | shasum -a 256 -c -
        mv "$work/$1" "$target"
    fi
}
fetch php.tgz 5e5032e8244a2367b1e8a9c70ff6f793dee7433966c9291da85fadf2167cd55f https://dl.static-php.dev/static-php-cli/bulk/php-8.5.8-cli-macos-aarch64.tar.gz
fetch pint a10afc9ab15baa9fdd2256315bf8d8c0ae2bd3eee4d1edfade4bdc9b5fbaeb8d https://raw.githubusercontent.com/laravel/pint/56b81ee527ee7478615b53ac5c344839f8a9f131/builds/pint
fetch php-cs-fixer.phar b5250585d52f38ab769a53af0be737ae8723aaf67e2f195ebdbae8a086e7a5f0 https://github.com/PHP-CS-Fixer/PHP-CS-Fixer/releases/download/v3.95.33/php-cs-fixer.phar
fetch composer.phar c86ce603fe836bf0861a38c93ac566c8f1e69ac44b2445d9b7a6a17ea2e9972a https://getcomposer.org/download/2.9.5/composer.phar
fetch deptrac.zip f84c05cad308b9a6e2f3b7e6d447df4733441df139b41c7ed5d61ca35430d78f https://api.github.com/repos/deptrac/deptrac/zipball/a3aa98dedc6c6d1cda7cdd067032be0b3e7ad777
tar -xzf "$cache/php.tgz" -C "$bundle" php
cp -R "$cache/pint" "$cache/php-cs-fixer.phar" src/runtimes/config src/runtimes/fixers "$bundle/"
mkdir "$bundle/deptrac"
tar -xf "$cache/deptrac.zip" --strip-components 1 -C "$bundle/deptrac"
export COMPOSER_HOME="$work/composer" COMPOSER_CACHE_DIR="$cache/composer"
cp -R src/runtimes/phpstan "$bundle/"
for tool in deptrac phpstan; do
    "$bundle/php" -n "$cache/composer.phar" install --working-dir="$bundle/$tool" --no-dev --no-plugins --no-scripts --no-interaction --prefer-dist --no-progress --quiet
done
TMPDIR="$work" "$bundle/php" -n -d memory_limit=1G "$bundle/phpstan/vendor/bin/phpstan" analyse --configuration="$bundle/phpstan/config/rules.neon.php" --no-progress
python3 -m pip install --disable-pip-version-check --only-binary=:all: --no-deps --target "$work/packages" nlohmann_json==3.12.0 PyYAML==6.0.3
PYTHONPATH="$work/packages" python3 -B src/tools/generate_contract.py "$work"
archive=node-v24.14.0-darwin-arm64.tar.gz
fetch "$archive" a1a54f46a750d2523d628d924aab61758a51c9dad3e0238beb14141be9615dd3 "https://nodejs.org/dist/v24.14.0/$archive"
tar -xzf "$cache/$archive" -C "$work"
node="$work/${archive%.tar.gz}"
cp "$node/bin/node" "$bundle/"
cp -R src/runtimes/eslint "$bundle/"
"$bundle/node" "$node/lib/node_modules/npm/bin/npm-cli.js" ci --prefix "$bundle/eslint" --ignore-scripts --no-audit --no-fund
(cd "$bundle/eslint" && ../node check-rule-files.js)
rm "$bundle/eslint/check-rule-files.js" "$bundle/eslint"/rules.eslint.*.js
COPYFILE_DISABLE=1 tar -czf "$work/tools.tgz" -C "$bundle" .
clang++ -std=c++20 -O2 -fobjc-arc -framework Foundation -I"$work" -I"$work/packages/nlohmann_json/include" src/main.mm \
    -Wl,-sectcreate,__DATA_CONST,__tools,"$work/tools.tgz" -o "$work/lint-app-project"
codesign -f -s - "$work/lint-app-project"
mv "$work/lint-app-project" dist/
