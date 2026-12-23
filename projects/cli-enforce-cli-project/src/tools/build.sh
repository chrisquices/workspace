#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
prefix=$(brew --prefix)
llvm=$(brew --prefix llvm@21)
json_include=${JSON_INCLUDE:-../../vendor/native-cli/nlohmann_json/include}
if [[ ! -f "$json_include/nlohmann/json.hpp" ]]; then json_include="$prefix/include"; fi
jsonata=../../node_modules/jsonata
[[ -f "$jsonata/jsonata.min.js" ]] || { echo "Install the workspace dependencies before building." >&2; exit 1; }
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

# Generate a sorted registry from the filenames and first-line descriptions.
{
 for file in src/rules/*.cpp; do echo "#include \"${file#src/}\""; done
 echo 'namespace cli {const vector<Rule>& rules(){static const vector<Rule> all={'
 for file in src/rules/*.cpp; do
   name=${file##*/}
   [[ "$name" =~ ^(cli\.[a-z0-9-]+\.[a-z0-9-]+\.((ban|require)-[a-z0-9-]+))\.p([1-9][0-9]*)\.cpp$ ]] || { echo "Invalid rule name $file" >&2; exit 1; }
   rule=${BASH_REMATCH[1]} function=${BASH_REMATCH[2]//-/_} priority=${BASH_REMATCH[4]}
   IFS= read -r line < "$file"
   [[ "$line" == '// @description '?* ]] || { echo "Missing description in $file" >&2; exit 1; }
   desc=${line#// @description }
   contract=false
   if [[ $rule == cli.source.contract.* ]] || grep -q '^// @requires-contract$' "$file"; then contract=true; fi
   repair=false
   if grep -q '^// @autofix$' "$file"; then repair=true; fi
   echo "{\"$rule\", $priority, R\"desc($desc)desc\", $function, $repair, $contract},"
 done
 echo '};return all;}}'
} > "$work/rules.cpp"
flags=(-std=c++20 -O2 -DNDEBUG -arch arm64 -Isrc -Isrc/core -Isrc/helpers -I"$work" -I"$json_include" -I"$prefix/include" -isystem "$llvm/include" -Wno-unqualified-std-cast-call)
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
 "$llvm"/lib/libclang*.a "$llvm"/lib/libLLVM*.a "$prefix"/lib/lib{yaml,pcre2-8,zstd}.a \
 -lz -lxml2 -lcurses -framework Foundation -framework Security -framework JavaScriptCore -o "$out"
strip -x "$out"
codesign --force -s - "$out"
codesign --verify --strict "$out"
[[ ! -L dist && ! -L dist/enforce-cli-project && ! -d dist/enforce-cli-project ]]
mkdir -p dist
mv -f "$out" dist/enforce-cli-project
