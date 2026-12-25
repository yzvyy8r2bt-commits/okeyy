# iki paketi (a: işaretsiz, b: "oyun" işaretli) aynı tablette dik ve yatay tutarak açar, açıkken de çevirir
P=com.kahveusulu.okey101; S=/tmp/s; mkdir -p $S; D=$S/durum.txt
adb shell getprop ro.build.version.release | tee $D; adb shell wm size | tee -a $D; adb shell wm density | tee -a $D
adb shell settings put global hide_error_dialogs 1; adb shell settings put secure immersive_mode_confirmations confirmed; adb shell settings put system accelerometer_rotation 0
cevir() { adb shell settings put system user_rotation $1; adb shell cmd window user-rotation lock $1 >/dev/null 2>&1; adb shell cmd window set-user-rotation lock $1 >/dev/null 2>&1; sleep 4; }
yaz() { echo "== paket $1 · $2" | tee -a $D; adb shell dumpsys window displays | grep -oE "mRotation=[0-9]|cur=[0-9x]+" | sort -u | tr '\n' ' ' | tee -a $D; adb shell dumpsys activity activities | grep -A60 "ResumedActivity.*$P\|topResumedActivity.*$P" | grep -oE "mBounds=Rect\([0-9, -]+\)" | sort | uniq -c | sort -rn | head -3 | tr '\n' ' ' | tee -a $D; echo | tee -a $D; adb exec-out screencap -p > $S/$1_$2.png; }
for k in a b; do adb uninstall $P >/dev/null 2>&1; adb install -r /tmp/$k.apk >/dev/null || echo "KURULAMADI $k" | tee -a $D
  for y in 0 1; do cevir $y; adb shell am force-stop $P; sleep 2; adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 32; yaz $k yon${y}_acilis; cevir $((1-y)); sleep 5; yaz $k yon${y}_cevrildi; done; done
adb logcat -d | grep -E "FATAL EXCEPTION|ANR in com.kahve" | head -5 | tee -a $D; true
