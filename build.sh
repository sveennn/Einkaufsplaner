#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}}
tools="$sdk/build-tools/36.0.0"
legacy_tools="$sdk/build-tools/28.0.3"
compile_jar="$sdk/platforms/android-36.1/android.jar"
java_jar="$sdk/platforms/android-28/android.jar"
mkdir -p .build
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

jsoup=.build/jsoup-1.18.3.jar
checksum=5be1ccd3228ae5fd6eed1bd6d827bac2bc65b91c20e9957d16ea65f739f15302
if ! [ -f "$jsoup" ]; then
    curl --fail --silent --show-error --location --max-time 30 \
        https://repo.maven.apache.org/maven2/org/jsoup/jsoup/1.18.3/jsoup-1.18.3.jar -o "$work/jsoup.jar"
    printf '%s  %s\n' "$checksum" "$work/jsoup.jar" | shasum -a 256 --check --status
    mv "$work/jsoup.jar" "$jsoup"
fi
printf '%s  %s\n' "$checksum" "$jsoup" | shasum -a 256 --check --status
unzip -q "$jsoup" 'org/jsoup/*' -d "$work/jsoup"
(cd "$work/jsoup" && zip -qr "$work/jsoup-android.jar" org)

mkdir -p "$work/classes"
javac -encoding UTF-8 -source 8 -target 8 -classpath "$java_jar:$jsoup" \
    -d "$work/classes" app/java/*.java
"$legacy_tools/d8" --min-api 26 --lib "$java_jar" --output "$work" \
    "$work"/classes/ch/einkaufsplaner/app/*.class "$work/jsoup-android.jar"

"$tools/aapt2" compile --dir app/res -o "$work/res.zip"
"$tools/aapt2" link -I "$compile_jar" --manifest app/AndroidManifest.xml \
    -A app/assets -o "$work/app.apk" "$work/res.zip"
(cd "$work" && zip -q app.apk classes.dex)
"$tools/zipalign" -f 4 "$work/app.apk" "$work/aligned.apk"

key=${EINKAUFSPLANER_KEYSTORE:-$PWD/.signing.jks}
if ! [ -f "$key" ]; then
    (umask 077
    openssl rand -hex 24 > "$key.pass"
    keytool -genkeypair -alias einkaufsplaner -keystore "$key" -keyalg RSA -keysize 3072 \
        -validity 10000 -storepass:file "$key.pass" -keypass:file "$key.pass" -dname CN=Einkaufsplaner)
fi
out=../Einkaufsplaner.apk
"$legacy_tools/apksigner" sign --ks "$key" --ks-pass "file:$key.pass" --out "$out" "$work/aligned.apk"
"$legacy_tools/apksigner" verify --verbose "$out"
chmod 644 "$out"
