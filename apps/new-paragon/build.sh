#!/bin/zsh
set -eu
cd -P "${0:A:h}"
npm --prefix desktop run build
swift build --scratch-path build/swift -c release
bin=$(swift build --scratch-path build/swift -c release --show-bin-path)
contents=build/Paragon.app/Contents
mkdir -p "$contents/MacOS" "$contents/Resources/desktop"
cp "$bin/Paragon" "$contents/MacOS/Paragon"
cp Resources/Info.plist "$contents/"
cp -Rf "$bin/GRDB_GRDB.bundle" "$contents/Resources/"
cp Resources/Paragon.icns Resources/pixai-tags.json Resources/tag-groups.json "$contents/Resources/"
cp desktop/third-party/signalsmith-stretch/LICENSE.txt "$contents/Resources/Signalsmith-Stretch-LICENSE.txt"
cp desktop/index.html desktop/dist/app.{js,css} "$contents/Resources/desktop/"
codesign --force --sign - build/Paragon.app
codesign --verify --strict build/Paragon.app
