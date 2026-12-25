# iki paketi (a: işaretsiz, b: "oyun" işaretli) aynı tablette dik ve yatay tutarak açar
P=com.kahveusulu.okey101; S=/tmp/s; mkdir -p $S; D=$S/durum.txt
adb shell getprop ro.build.version.release | tee $D; adb shell wm size | tee -a $D; adb shell wm density | tee -a $D
adb shell settings put global hide_error_dialogs 1; adb shell settings put secure immersive_mode_confirmations confirmed; adb shell settings put system accelerometer_rotation 0
for k in a b; do adb uninstall $P >/dev/null 2>&1; adb install -r /tmp/$k.apk >/dev/null || echo "KURULAMADI $k" | tee -a $D
  for y in 0 1; do adb shell settings put system user_rotation $y; adb shell am force-stop $P; sleep 2; adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 30
    echo "== paket $k · telefon yönü $y" | tee -a $D; adb shell dumpsys activity activities | grep -E "mBounds=|requestedOrientation|mRequestedOrientation|screenOrientation|isUniversalResizeable|IgnoreOrientation|appCategory" | sort | uniq -c | head -14 | tee -a $D; adb shell dumpsys window displays | grep -E "mRotation=|mCurrentOrientation|cur=" | head -4 | tee -a $D
    adb exec-out screencap -p > $S/${k}_yon$y.png; done; done
adb logcat -d | grep -E "FATAL EXCEPTION|ANR in" | head -5 | tee -a $D; true
