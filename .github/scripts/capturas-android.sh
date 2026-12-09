#!/usr/bin/env bash
# Lo ejecuta `screenshots-android.yml` con el emulador ya arrancado.
set -x
mkdir -p out
adb install -r universal.apk
adb shell wm size > out/tamano.txt
# Barra de estado limpia (modo demo de SystemUI): 9:41, batería llena, wifi.
adb shell settings put global sysui_demo_allowed 1
demo() { adb shell am broadcast -a com.android.systemui.demo -e command "$@"; }
demo enter
demo clock -e hhmm 0941
demo battery -e level 100 -e plugged false
demo network -e wifi show -e level 4 -e mobile show -e datatype none -e level 4
demo notifications -e visible false
maestro test --test-output-dir "$PWD/out" .maestro/screenshots/flow-android.yaml || true
adb exec-out screencap -p > out/zz-final.png || true
ls -la out
