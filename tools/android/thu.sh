#!/bin/bash
# thu.sh <thư mục ảnh>: cài lgtm.apk vào máy Android đang nối, mở lên, bấm qua vài trang, chụp lại. App chết giữa chừng thì báo lỗi.
set -u
OUT=${1:-anh}; APP=io.github.maithuchaidang.lgtm; mkdir -p "$OUT"
shot() { adb exec-out screencap -p > "$OUT/$1.png"; }
alive() { adb shell pidof $APP > /dev/null || { echo "APP CHẾT ở bước $1"; adb logcat -d -t 400 > "$OUT/logcat.txt"; grep -A25 "FATAL EXCEPTION" "$OUT/logcat.txt"; exit 1; }; }
adb install -r lgtm.apk || exit 1
adb logcat -c
adb shell am start -W -n $APP/.MainActivity
sleep 25; alive "mở app"; shot 1-mo
read -r W H < <(adb shell wm size | tail -1 | grep -oE '[0-9]+x[0-9]+' | tr x ' ')
# Máy tính bảng nằm ngang thì chiều rộng thật là số lớn hơn
adb shell dumpsys window displays | grep -qE "cur=${H}x${W}" && { T=$W; W=$H; H=$T; }
tap() { adb shell input tap $((W * $1 / 100)) $((H * $2 / 100)); }
tap 50 50; sleep 12; alive "vào trang Nhà"; shot 2-nha
# Tắt mạng: app phải chơi được không cần mạng
adb shell svc wifi disable; adb shell svc data disable
adb shell am force-stop $APP; adb shell am start -W -n $APP/.MainActivity; sleep 15; alive "mở lại khi mất mạng"
tap 50 50; sleep 10; shot 3-mat-mang
tap 30 25; sleep 25; alive "vào màn đầu"; shot 4-vao-man
adb shell input keyevent KEYCODE_BACK; sleep 4; alive "bấm Back trong màn"; shot 5-back
adb logcat -d | grep -E "$APP|Capacitor|chromium" | grep -iE "error|exception|uncaught" | head -20
adb shell dumpsys webviewupdate | grep -i "current webview"
echo ỔN
