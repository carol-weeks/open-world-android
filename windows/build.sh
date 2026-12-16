#!/usr/bin/env bash
# Primary owners: Carol Weeks and Joshua Hildebrand. GNU AGPL v3 or later.
# Build Open World for Windows on Linux:
#   nix-shell -p curl unzip zip nsis imagemagick --run windows/build.sh
# Makes windows/build/OpenWorld-Setup.exe and OpenWorld-Windows.zip from the game in ../www.
set -euo pipefail
cd "$(dirname "$0")"
EV=45.4.1   # Electron version
URL=https://github.com/electron/electron/releases/download/v$EV
ZIP=electron-v$EV-win32-x64.zip
VERSION=$(sed -n 's/.*"version": "\([^"]*\)".*/\1/p' app/package.json)
mkdir -p cache; rm -rf build; mkdir -p build/OpenWorld
[ -f cache/$ZIP ] || { curl -fL --retry 3 -o cache/$ZIP.part $URL/$ZIP; mv cache/$ZIP.part cache/$ZIP; }
curl -fsSL -o cache/SHASUMS256.txt $URL/SHASUMS256.txt
(cd cache && grep -F "*$ZIP" SHASUMS256.txt | sha256sum -c -)
D=build/OpenWorld
unzip -q cache/$ZIP -d $D
mv $D/electron.exe $D/OpenWorld.exe
mv $D/LICENSE $D/LICENSE.electron.txt
rm -f $D/resources/default_app.asar
cp ../LICENSE $D/LICENSE-OPEN-WORLD.txt
cp -r app $D/resources/app
cp -r ../www $D/resources/app/www
# 2.22.0: Windows gets every background song as an uncompressed WAV, taken from the desktop game
# (sona-groop/open-world cloned next to this repo). Phones keep the Ogg copies (GitHub size limits).
DESKTOP=${OPEN_WORLD_DESKTOP:-../../open-world}
if [ -d "$DESKTOP/sounds/music" ]; then
  wavs=""
  for f in $D/resources/app/www/sounds/music/*.ogg; do
    slug=$(basename "$f" .ogg)
    if [ -f "$DESKTOP/sounds/music/$slug.wav" ]; then
      cp "$DESKTOP/sounds/music/$slug.wav" $D/resources/app/www/sounds/music/
      rm "$f"
      wavs="$wavs\"$slug\","
    fi
  done
  echo "for (const s of [$wavs]) MUSIC_EXT[s] = \"wav\";   // added by windows/build.sh" >> $D/resources/app/www/family.js
  echo "Uncompressed songs from $DESKTOP: $(ls $D/resources/app/www/sounds/music/*.wav | wc -l) WAV, $(ls $D/resources/app/www/sounds/music/*.ogg 2>/dev/null | wc -l) Ogg left"
else
  echo "No desktop game at $DESKTOP: the background songs stay Ogg."
fi
magick ../www/icon-512.png -define icon:auto-resize=256,64,48,32,16 $D/resources/app/icon.ico
(cd build && zip -qr9 OpenWorld-Windows.zip OpenWorld)
makensis -V2 -DSRC=build/OpenWorld -DOUT=build/OpenWorld-Setup.exe -DVERSION=$VERSION -NOCD installer.nsi
ls -l build
