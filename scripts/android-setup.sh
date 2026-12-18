#!/usr/bin/env bash
# Prepara el proyecto Android y agrega los permisos de cámara y fotos. Se puede repetir sin problema.
set -euo pipefail
cd "$(dirname "$0")/.."

MANIFEST="android/app/src/main/AndroidManifest.xml"

[ -d dist ] || npm run build
[ -d android ] || npx cap add android

for p in CAMERA READ_MEDIA_IMAGES; do
  if ! grep -q "android.permission.$p" "$MANIFEST"; then
    perl -0pi -e "s#</manifest>#    <uses-permission android:name=\"android.permission.$p\" />\n</manifest>#" "$MANIFEST"
  fi
done
if ! grep -q 'READ_EXTERNAL_STORAGE' "$MANIFEST"; then
  perl -0pi -e 's#</manifest>#    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />\n</manifest>#' "$MANIFEST"
fi

npx cap sync android
echo "Listo. Abre el proyecto con: npx cap open android"
