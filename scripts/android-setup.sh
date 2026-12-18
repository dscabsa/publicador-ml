#!/usr/bin/env bash
# Prepara el proyecto Android: permisos de cámara y fotos, e ícono de la app. Se puede repetir sin problema.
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

# ícono de la app (generado con scripts/generar_iconos.py a partir de icono-negro.png)
cp -r resources/android/res/. android/app/src/main/res/

npx cap sync android
echo "Listo. Abre el proyecto con: npx cap open android"
