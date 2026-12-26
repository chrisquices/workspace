#!/bin/bash
set -euo pipefail
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
export LC_ALL=C
die(){ echo "$*" >&2; exit 1; }
for tool in clang++ codesign strip shasum python3 curl tar; do
    command -v "$tool" >/dev/null || die "Missing build tool: $tool"
done
cd "$(dirname "$0")"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
# Verified static libraries for Apple silicon macOS 26.
cache="$HOME/Library/Caches/cli-superlint"
mkdir -p "$cache"
bottle(){
    local package=$1 hash=$2 archive="$cache/$2.tar.gz"
    if [[ ! -f "$archive" ]]; then
        curl --proto '=https' --proto-redir '=https' -fsSL --retry 3 -H 'Authorization: Bearer QQ==' \
            "https://ghcr.io/v2/homebrew/core/$package/blobs/sha256:$hash" -o "$work/$hash"
        echo "$hash  $work/$hash" | shasum -a 256 -c - >/dev/null
        mv "$work/$hash" "$archive"
    else
        echo "$hash  $archive" | shasum -a 256 -c - >/dev/null
    fi
    tar -xzf "$archive" -C "$work" "$3/include" "$3/lib/*.a"
}
bottle llvm/21 aef68da81e94be677a2260d4901f156b54e70fbde69a92c0b47d28573eca0f8e llvm@21/21.1.8_1
bottle libyaml ccfa9b03cc309ee805fe13767172a1fb1698cbdda862919a883cdf052c60cb48 libyaml/0.2.7
bottle pcre2 475d36ffae1f472554eac1fd96ca3ead3840c3d8fd2d34b257d2d7c4c1e5a17f pcre2/10.49
bottle zstd 406c93bb4ed7d09e857ba4d00e30fb72c2f6e7d610bd5e888a498b9269c957c4 zstd/1.6.0
llvm="$work/llvm@21/21.1.8_1"
yaml="$work/libyaml/0.2.7"
pcre="$work/pcre2/10.49"
zstd="$work/zstd/1.6.0"
python3 -m pip install --disable-pip-version-check --only-binary=:all: --no-deps --target "$work/packages" nlohmann_json==3.12.0 PyYAML==6.0.3
PYTHONPATH="$work/packages" python3 -B src/tools/generate_contract.py "$work"
json_include="$work/packages/nlohmann_json/include"
jsonata="$work/package"
curl -fsSL https://registry.npmjs.org/jsonata/-/jsonata-2.3.3.tgz -o "$work/jsonata.tgz"
tar -xzf "$work/jsonata.tgz" -C "$work" package/jsonata.min.js
[[ $(shasum -a 256 "$jsonata/jsonata.min.js" | cut -d' ' -f1) == ca7cb1da4e7f898d511e6393e49e5dcb2dbe79fd7f5bec05c28424dfe8a27b79 ]] || die "Expected the locked JSONata 2.3.3 bundle."
{
 echo '#pragma once'
 echo 'namespace resources {'
 embed(){
    echo "inline constexpr char $1[] = R\"resource("
    shift
    for file; do cat "$file"; echo; done
    echo ')resource";'
 }
 embed projectSchema src/helpers/project-contract.schema.yaml
 embed schema src/helpers/cli-contract.schema.yaml
 echo "inline constexpr char generatorSha256[] = \"$(shasum -a 256 src/tools/generate_contract.py | cut -d' ' -f1)\";"
 embed expressions "$jsonata/jsonata.min.js" src/tools/resolve-expressions.js
 echo '}'
} > "$work/resources.hpp"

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
cp -R "$cache/pint" "$cache/php-cs-fixer.phar" "$bundle/"
mkdir "$bundle/deptrac"
tar -xf "$cache/deptrac.zip" --strip-components 1 -C "$bundle/deptrac"
export COMPOSER_HOME="$work/composer" COMPOSER_CACHE_DIR="$cache/composer"
cp -R src/runtimes/phpstan "$bundle/"
cp -R src/runtimes/eslint "$bundle/"
python3 -B src/tools/register_rules.py "$work"
for tool in deptrac phpstan; do
    "$bundle/php" -n "$cache/composer.phar" install --working-dir="$bundle/$tool" --no-dev --no-plugins --no-scripts --no-interaction --prefer-dist --no-progress --quiet
done
TMPDIR="$work" "$bundle/php" -n -d memory_limit=1G "$bundle/phpstan/vendor/bin/phpstan" analyse --configuration="$bundle/phpstan/config/rules.neon.php" --no-progress
archive=node-v24.14.0-darwin-arm64.tar.gz
fetch "$archive" a1a54f46a750d2523d628d924aab61758a51c9dad3e0238beb14141be9615dd3 "https://nodejs.org/dist/v24.14.0/$archive"
tar -xzf "$cache/$archive" -C "$work"
node="$work/${archive%.tar.gz}"
cp "$node/bin/node" "$bundle/"

"$bundle/node" "$node/lib/node_modules/npm/bin/npm-cli.js" ci --prefix "$bundle/eslint" --ignore-scripts --no-audit --no-fund
(cd "$bundle/eslint" && ../node check-rule-files.js)
rm "$bundle/eslint/check-rule-files.js" "$bundle/eslint"/eslint.eslint.*.js
COPYFILE_DISABLE=1 tar -czf "$work/tools.tgz" -C "$bundle" .
flags=(-std=c++20 -O2 -DNDEBUG -arch arm64 -Isrc -Isrc/core -Isrc/helpers -I"$work" -I"$json_include" -I"$yaml/include" -I"$pcre/include" -I"$zstd/include" -isystem "$llvm/include" -Wno-unqualified-std-cast-call)
compile(){
 local file=$1
 shift
 clang++ "${flags[@]}" "$@" -c "$file" -o "$work/$(basename "$file").o"
}
compile src/helpers/native_syntax.cpp -fno-rtti &
parser=$!
compile src/helpers/inspect_binary.cpp -fno-rtti &
binary=$!
compile src/core/register_cli.cpp &
rules=$!
for file in src/core/{behavior,contract,engine}.cpp src/main.mm src/core/skills.cpp src/helpers/*.mm src/helpers/{skill_directories,skill_document,reference_files,manifest_files,workflow_metadata}.cpp; do
 compile "$file" -fobjc-arc
done
wait "$parser"; wait "$binary"; wait "$rules"
out="$work/superlint"
clang++ -arch arm64 -Wl,-sectcreate,__DATA_CONST,__tools,"$work/tools.tgz" -Wl,-dead_strip "$work"/*.o \
 "$llvm"/lib/libclang*.a "$llvm"/lib/libLLVM*.a "$yaml/lib/libyaml.a" "$pcre/lib/libpcre2-8.a" "$zstd/lib/libzstd.a" \
 -lz -lxml2 -lcurses -framework Foundation -framework Security -framework JavaScriptCore -o "$out"
strip -x "$out"
codesign --force -s - "$out"
codesign --verify --strict "$out"
[[ ! -L dist && ! -L dist/superlint && ! -d dist/superlint ]]
mkdir -p dist
mv -f "$out" dist/superlint
