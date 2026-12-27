#!/bin/zsh
# 安装在单独的应用沙盒中。原版的包名、签名和存档不参与此构建。
set -eu
cd "$(dirname "$0")"
ROOT=$(cd ../..; pwd)
SDK=${ANDROID_HOME:-$HOME/Library/Android/sdk}
if [[ ! -d "$SDK" && -d /opt/homebrew/share/android-commandlinetools ]]; then SDK=/opt/homebrew/share/android-commandlinetools; fi
BT="$SDK/build-tools/${BUILD_TOOLS:-35.0.0}"
JAR="$SDK/platforms/android-${PLATFORM:-35}/android.jar"
[[ -f "$JAR" ]] || JAR="$SDK/platforms/android-36/android.jar"
[[ -x "$BT/aapt2" && -f "$JAR" ]] || { echo "缺少 Android SDK 35 或 36"; exit 1; }
[[ -f "$ROOT/index.html" && -d three ]] || exit 2
mkdir -p out
D=$(mktemp -d "$PWD/out/preview.XXXXXXXX")
W="$D/assets/www"
mkdir -p "$W" "$D/cls" "$D/gen"
for f in "$ROOT"/*.html; do [[ "${f:t}" == view.html ]] || cp "$f" "$W/"; done
python3 stage.py "$W"
cp -R three "$W/three"
cp web/app.js "$W/app.js"
if [[ "${JH_METRICS:-0}" = 1 || "${JH_LAB:-0}" = 1 ]]; then cat web/measure.js >> "$W/app.js"; fi
if [[ "${JH_LAB:-0}" = 1 ]]; then
  mkdir -p "$W/test"
  cp "$ROOT"/tools/test/{look,thumb,play,helm}.js "$W/test/"
  cat web/bench.js >> "$W/app.js"
  echo '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>设备回归</title><style>*{margin:0;border:0}main,iframe{position:fixed;inset:0;width:100%;height:100%;background:#0c1413;color:white}</style><main id="lab"></main>' > "$W/lab.html"
fi
python3 patch.py "$W"
# Preview does not contact a remote server, even if a later HTML change adds a network reference.
cp -R res "$D/"
sed -i '' 's/>机械急诊室</>机械急诊室·试</' "$D/res/values/values.xml"
sed -e 's/package="game.jijiu.app"/package="game.jijiu.eight"/' -e 's/android:name="\.Main"/android:name="game.jijiu.app.Main"/' -e '/android.permission.INTERNET/d' AndroidManifest.xml > "$D/AndroidManifest.xml"
CODE=$(date +%y%j%H%M)
NAME=0.4.$(date +%m%d.%H%M)
"$BT/aapt2" compile --dir "$D/res" -o "$D/res.zip"
"$BT/aapt2" link -o "$D/base.apk" -I "$JAR" --manifest "$D/AndroidManifest.xml" --java "$D/gen" -A "$D/assets" --version-code "$CODE" --version-name "$NAME" "$D/res.zip"
javac --release 11 -Xlint:-options -cp "$JAR" -d "$D/cls" src/**/*.java "$D"/gen/**/*.java
"$BT/d8" --release --min-api 26 --lib "$JAR" --output "$D" "$D"/cls/**/*.class
(cd "$D" && zip -qj base.apk classes.dex)
"$BT/zipalign" -f 4 "$D/base.apk" "$D/aligned.apk"
KEY="${PREVIEW_KEY:-$HOME/.android/butingji-eight-preview.keystore}"
if [[ ! -f "$KEY" ]]; then
  echo '首次生成本地试玩签名。后续更新必须使用同一签名。'
  (umask 077; mkdir -p "${KEY:h}"; keytool -genkeypair -keystore "$KEY" -storepass android -keypass android -alias preview -keyalg RSA -keysize 2048 -validity 4000 -dname 'CN=Local Game Preview')
fi
LABEL=渡鸦八章试玩
if [[ "${JH_LAB:-0}" = 1 ]]; then LABEL=本机测量; fi
APK="$PWD/out/机械急诊室-$LABEL-$NAME.apk"
"$BT/apksigner" sign --ks "$KEY" --ks-pass pass:android --key-pass pass:android --ks-key-alias preview --out "$APK" "$D/aligned.apk"
"$BT/apksigner" verify "$APK"
"$BT/aapt" dump badging "$APK" | grep -E '^(package|launchable-activity|application-label):'
shasum -a 256 "$APK"
echo "打包目录 $D"
