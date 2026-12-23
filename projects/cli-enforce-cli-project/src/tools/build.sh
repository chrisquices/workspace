#!/bin/bash
set -euo pipefail
export LC_ALL=C
die(){ echo "$*" >&2; exit 1; }
for tool in clang++ brew codesign strip shasum; do
    command -v "$tool" >/dev/null || die "Missing build tool: $tool"
done
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
prefix=$(brew --prefix)
pinned(){
    local path
    path=$(brew --prefix "$1")
    [[ -d "$path" && $(basename "$(cd "$path" && pwd -P)") == "$2" ]] || die "Expected $1 version $2"
    echo "$path"
}
llvm=$(pinned llvm@21 21.1.8)
yaml=$(pinned libyaml 0.2.5)
pcre=$(pinned pcre2 10.47_1)
zstd=$(pinned zstd 1.6.0)
json_include=${JSON_INCLUDE:-../../vendor/native-cli/nlohmann_json/include}
if [[ ! -f "$json_include/nlohmann/json.hpp" ]]; then json_include="$prefix/include"; fi
[[ -f "$json_include/nlohmann/json.hpp" ]] || die "Install nlohmann_json 3.12.0 or set JSON_INCLUDE to its include folder."
jsonata=../../node_modules/jsonata
[[ -f "$jsonata/jsonata.min.js" ]] || { echo "Install the workspace dependencies before building." >&2; exit 1; }
[[ $(shasum -a 256 "$jsonata/jsonata.min.js" | cut -d' ' -f1) == ca7cb1da4e7f898d511e6393e49e5dcb2dbe79fd7f5bec05c28424dfe8a27b79 ]] || die "Expected the locked JSONata 2.3.3 bundle. Run npm ci --ignore-scripts at the workspace root."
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
 embed contract contract.yaml
 embed expressions "$jsonata/jsonata.min.js" src/tools/resolve-expressions.js
 echo '}'
} > "$work/resources.hpp"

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
out="$work/enforce-cli-project"
clang++ -arch arm64 -Wl,-dead_strip,-lto_library,"$llvm/lib/libLTO.dylib" "$work"/*.o \
 "$llvm"/lib/libclang*.a "$llvm"/lib/libLLVM*.a "$yaml/lib/libyaml.a" "$pcre/lib/libpcre2-8.a" "$zstd/lib/libzstd.a" \
 -lz -lxml2 -lcurses -framework Foundation -framework Security -framework JavaScriptCore -o "$out"
strip -x "$out"
codesign --force -s - "$out"
codesign --verify --strict "$out"
[[ ! -L dist && ! -L dist/enforce-cli-project && ! -d dist/enforce-cli-project ]]
mkdir -p dist
mv -f "$out" dist/enforce-cli-project
