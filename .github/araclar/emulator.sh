# sanal telefonda çalışır (emulator-deneme.yml)
P=com.kahveusulu.okey101; S=/tmp/s
adb install -r /tmp/u.apk; adb logcat -c
ac() { # $1: ad, $2: saniye
  adb shell am force-stop $P; adb shell "screenrecord --time-limit $2 --size 1280x576 /sdcard/$1.mp4" & sleep 1
  adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; wait; adb pull /sdcard/$1.mp4 $S/$1.mp4 >/dev/null
}
dokun() { # ekrandaki yazıya dokunur
  adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb pull /sdcard/u.xml /tmp/u.xml >/dev/null 2>&1
  X=$(python3 -c "import re,sys;s=open('/tmp/u.xml',encoding='utf8').read();m=re.search(r'text=\"[^\"]*'+sys.argv[1]+r'[^\"]*\"[^>]*bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]',s);print((int(m[1])+int(m[3]))//2,(int(m[2])+int(m[4]))//2) if m else print('')" "$1")
  echo "dokun '$1' -> ${X:-YOK}" | tee -a $S/durum.txt; [ -n "$X" ] && adb shell input tap $X
}
if [ "$SENARYO" = guncelle ]; then
  adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 25; adb exec-out screencap -p > $S/1_eski.png
  adb shell "screenrecord --time-limit 45 --size 1280x576 /sdcard/guncelle.mp4" & sleep 1; dokun 'imdi g'; wait; adb pull /sdcard/guncelle.mp4 $S/guncelle.mp4 >/dev/null; adb exec-out screencap -p > $S/2_sonra.png
  ac ikinci 14; adb exec-out screencap -p > $S/3_ikinci_acilis.png
else
  ac ilk 26; adb exec-out screencap -p > $S/ilk_son.png
  ac ikinci 14; adb exec-out screencap -p > $S/ikinci_son.png
fi
adb shell dumpsys activity activities | grep -m3 -i "ResumedActivity" >> $S/durum.txt
adb shell pidof $P >> $S/durum.txt
adb logcat -d > /tmp/log.txt
grep -E "FATAL EXCEPTION|AndroidRuntime|ReactNativeJS|ExpoVideo|dev.expo.updates|libc.*Fatal|ANR in" /tmp/log.txt | grep -v "Calling main entry\|Shutting down VM\|VM exiting" | cut -c1-260 | head -80 > $S/hatalar.txt
echo "çökme: $(grep -ciE 'FATAL EXCEPTION' /tmp/log.txt)" >> $S/durum.txt
adb shell input keyevent KEYCODE_HOME; sleep 2; adb shell input swipe 540 1800 540 300 300; sleep 3; adb exec-out screencap -p > $S/simgeler.png
cat $S/durum.txt $S/hatalar.txt; true
