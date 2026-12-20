#!/usr/bin/env bash
# Prepara el proyecto Android: permisos (cámara, fotos, instalar actualizaciones), versión, firma e ícono. Se puede repetir sin problema.
set -euo pipefail
cd "$(dirname "$0")/.."

MANIFEST="android/app/src/main/AndroidManifest.xml"

[ -d dist ] || npm run build
[ -d android ] || npx cap add android

for p in CAMERA READ_MEDIA_IMAGES REQUEST_INSTALL_PACKAGES; do
  if ! grep -q "android.permission.$p" "$MANIFEST"; then
    perl -0pi -e "s#</manifest>#    <uses-permission android:name=\"android.permission.$p\" />\n</manifest>#" "$MANIFEST"
  fi
done
if ! grep -q 'READ_EXTERNAL_STORAGE' "$MANIFEST"; then
  perl -0pi -e 's#</manifest>#    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />\n</manifest>#' "$MANIFEST"
fi

GRADLE="android/app/build.gradle"
if ! grep -q "publicador-ml: version" "$GRADLE"; then
  cat >> "$GRADLE" <<'GRADLE'

// publicador-ml: version y firma desde el entorno (GitHub Actions).
// VERSION_CODE = numero de corrida; la app lo compara con el ultimo Release para actualizarse.
// KEYSTORE_FILE / KEYSTORE_PASSWORD = llave fija: sin ella Android no instala una version encima de otra.
android {
    defaultConfig {
        versionCode Integer.parseInt(System.getenv("VERSION_CODE") ?: "1")
        versionName "1.0." + (System.getenv("VERSION_CODE") ?: "1")
    }
    if (System.getenv("KEYSTORE_FILE")) {
        signingConfigs {
            fija {
                storeFile file(System.getenv("KEYSTORE_FILE"))
                storePassword System.getenv("KEYSTORE_PASSWORD")
                keyAlias System.getenv("KEY_ALIAS") ?: "publicador"
                keyPassword System.getenv("KEYSTORE_PASSWORD")
            }
        }
        buildTypes {
            debug { signingConfig signingConfigs.fija }
        }
    }
}
GRADLE
fi

# ícono de la app (generado con scripts/generar_iconos.py a partir de icono-negro.png)
cp -r resources/android/res/. android/app/src/main/res/

# splash de Android 12+: fondo oscuro con el ícono, luego el tema normal de la app
STYLES="android/app/src/main/res/values/styles.xml"
if ! grep -q "windowSplashScreenBackground" "$STYLES"; then
  perl -0pi -e 's#(<style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">)#$1\n        <item name="windowSplashScreenBackground">\@color/ic_launcher_background</item>\n        <item name="windowSplashScreenAnimatedIcon">\@mipmap/ic_launcher_foreground</item>\n        <item name="postSplashScreenTheme">\@style/AppTheme.NoActionBar</item>#' "$STYLES"
fi

# Los borradores guardan sus fotos en files/: compartirlas con Claude necesita esa carpeta en el FileProvider
PATHS="android/app/src/main/res/xml/file_paths.xml"
if [ -f "$PATHS" ] && ! grep -q "files-path" "$PATHS"; then
  sed -i 's#</paths>#    <files-path name="borradores" path="." />\n</paths>#' "$PATHS"
fi

npx cap sync android
echo "Listo. Abre el proyecto con: npx cap open android"
