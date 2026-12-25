# sanal telefonda çalışır (emulator-deneme.yml)
P=com.kahveusulu.okey101; S=/tmp/s
adb install -r /tmp/u.apk; adb logcat -c
ac() { # $1: ad, $2: saniye
  adb shell am force-stop $P; adb shell "screenrecord --time-limit $2 --size 1280x576 /sdcard/$1.mp4" & sleep 1
  adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; wait; adb pull /sdcard/$1.mp4 $S/$1.mp4 >/dev/null
}
ac ilk 26; adb exec-out screencap -p > $S/ilk_son.png
ac ikinci 14; adb exec-out screencap -p > $S/ikinci_son.png
adb shell dumpsys activity activities | grep -m3 -i "ResumedActivity" > $S/durum.txt
adb shell pidof $P >> $S/durum.txt
adb logcat -d > /tmp/log.txt
grep -E "FATAL EXCEPTION|AndroidRuntime|ReactNativeJS|ExpoVideo|libc.*Fatal|ANR in" /tmp/log.txt | grep -v "Calling main entry\|Shutting down VM\|VM exiting" | cut -c1-260 | head -80 > $S/hatalar.txt
grep -ciE "FATAL EXCEPTION" /tmp/log.txt >> $S/durum.txt
adb shell input keyevent KEYCODE_HOME; sleep 2; adb shell input swipe 540 1800 540 300 300; sleep 3; adb exec-out screencap -p > $S/simgeler.png
cat $S/durum.txt $S/hatalar.txt; true
