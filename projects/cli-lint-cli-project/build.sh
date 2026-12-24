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
cache="$HOME/Library/Caches/cli-lint-cli-project"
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
 embed schema src/helpers/cli-contract.schema.yaml
 echo "inline constexpr char generatorSha256[] = \"$(shasum -a 256 src/tools/generate_contract.py | cut -d' ' -f1)\";"
 embed expressions "$jsonata/jsonata.min.js" src/tools/resolve-expressions.js
 echo '}'
} > "$work/resources.hpp"

shopt -s dotglob
for file in src/rules/*; do
    [[ -f "$file" && ! -L "$file" && -s "$file" && "$file" == *.cpp ]] || die "Invalid rule file: $file"
done
awk -f src/tools/register-rules.awk src/rules/*.cpp | sort -k1,1n -k2,2 | cut -d' ' -f3- > "$work/entries"
{
 for file in src/rules/*.cpp; do echo "#include \"${file#src/}\""; done
 echo 'namespace cli {const vector<Rule>& rules(){static const vector<Rule> all={'
 cat "$work/entries"
 echo '};return all;}}'
} > "$work/rules.cpp"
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
compile "$work/rules.cpp" &
rules=$!
for file in src/core/*.cpp src/main.mm src/helpers/*.mm; do
 compile "$file" -fobjc-arc
done
wait "$parser"; wait "$binary"; wait "$rules"
out="$work/lint-cli-project"
clang++ -arch arm64 -Wl,-dead_strip "$work"/*.o \
 "$llvm"/lib/libclang*.a "$llvm"/lib/libLLVM*.a "$yaml/lib/libyaml.a" "$pcre/lib/libpcre2-8.a" "$zstd/lib/libzstd.a" \
 -lz -lxml2 -lcurses -framework Foundation -framework Security -framework JavaScriptCore -o "$out"
strip -x "$out"
codesign --force -s - "$out"
codesign --verify --strict "$out"
[[ ! -L dist && ! -L dist/lint-cli-project && ! -d dist/lint-cli-project ]]
mkdir -p dist
mv -f "$out" dist/lint-cli-project
