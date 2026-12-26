#!/bin/zsh
# 一条命令打出安卓安装包：tools/android/build.sh        打的是当前文件夹里的内容，成品在 tools/android/out/
# 要有 Android SDK（build-tools 35、platform 35）和 JDK 11 以上。
# 签名文件不进仓库，默认用主仓库旁边 butingji-app/test.keystore，可以用 KEY=路径 换。换了签名就不能覆盖安装，玩家的成绩会丢。
set -e
cd "$(dirname "$0")"; ROOT=$(cd ../..; pwd)
SDK=${ANDROID_HOME:-$HOME/Library/Android/sdk}
[[ -d "$SDK" ]] || SDK=/opt/homebrew/share/android-commandlinetools
BT=$SDK/build-tools/35.0.0 JAR=$SDK/platforms/android-35/android.jar
[[ -f "$JAR" ]] || JAR=$SDK/platforms/android-36/android.jar
[ -x $BT/aapt2 ] && [ -f $JAR ] || { echo "缺 Android SDK：$BT 或 $JAR"; exit 1; }
KEY=${KEY:-$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")/../butingji-app/test.keystore}
if [ ! -f "$KEY" ]; then
  [ "$NEWKEY" = 1 ] || { echo "找不到签名文件 $KEY。确定要新建（手机上的旧包得先卸载，成绩会丢）就加 NEWKEY=1"; exit 1; }
  mkdir -p "$(dirname "$KEY")"; keytool -genkeypair -keystore "$KEY" -storepass android -keypass android -alias test -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Test" 2>/dev/null
fi
CODE=$(date +%y%j%H%M) NAME=0.1.$(date +%m%d.%H%M)   # 每次打包版本号都更大，能直接覆盖安装
mkdir -p out
D=$(mktemp -d "$PWD/out/original.XXXXXXXX")
mkdir -p "$D/apk/assets/www" "$D/cls" "$D/gen"; W="$D/apk/assets/www"

for f in $ROOT/*.html; do [ "${f:t}" = view.html ] || cp $f $W/; done
python3 stage.py "$W"; cp -R three $W/three; cp web/app.js $W/
find $W -name .DS_Store -delete
python3 patch.py $W

$BT/aapt2 compile --dir res -o $D/res.zip
$BT/aapt2 link -o $D/base.apk -I $JAR --manifest AndroidManifest.xml --java $D/gen -A $D/apk/assets --version-code $CODE --version-name $NAME $D/res.zip
javac --release 11 -Xlint:-options -cp $JAR -d $D/cls src/**/*.java $D/gen/**/*.java
$BT/d8 --release --min-api 26 --lib $JAR --output $D $D/cls/**/*.class
(cd "$D" && zip -qj base.apk classes.dex)
$BT/zipalign -f 4 $D/base.apk $D/aligned.apk
APK=out/机械急诊室-$NAME.apk
$BT/apksigner sign --ks "$KEY" --ks-pass pass:android --key-pass pass:android --ks-key-alias test --out "$APK" $D/aligned.apk
rm -f "$APK.idsig" $D/base.apk $D/aligned.apk; $BT/apksigner verify --print-certs "$APK" | head -1
echo "内容：$(git -C $ROOT log -1 --format='%h %s')$([ -z "$(git -C $ROOT status --porcelain)" ] || echo '，外加没提交的改动')"; ls -la "$APK"
