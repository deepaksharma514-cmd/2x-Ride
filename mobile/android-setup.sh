#!/usr/bin/env bash
# Usage: bash mobile/android-setup.sh <customer|partner>   (run from repo root, after `npx cap add android`)
set -euo pipefail
APP="$1"
RES="apps/$APP/android/app/src/main/res"
for d in mdpi hdpi xhdpi xxhdpi xxxhdpi; do
  cp "mobile/res/$APP-ic_launcher-$d.png" "$RES/mipmap-$d/ic_launcher.png"
  cp "mobile/res/$APP-ic_launcher_round-$d.png" "$RES/mipmap-$d/ic_launcher_round.png"
  cp "mobile/res/$APP-ic_launcher-$d.png" "$RES/mipmap-$d/ic_launcher_foreground.png"
done
rm -rf "$RES/mipmap-anydpi-v26"            # use our PNG icons instead of the default adaptive icon
find "$RES" -name 'splash.png' -exec cp "mobile/res/$APP-splash.png" {} \;
MANIFEST="apps/$APP/android/app/src/main/AndroidManifest.xml"
grep -q ACCESS_FINE_LOCATION "$MANIFEST" || sed -i 's#<uses-permission android:name="android.permission.INTERNET" />#<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />\n    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />\n    <uses-permission android:name="android.permission.VIBRATE" />#' "$MANIFEST"
echo "Android project ready for $APP"
