P=com.kahveusulu.okey101; S=/tmp/s
adb shell svc wifi disable; adb shell svc data disable; sleep 2   # internet yok: canlı güncelleme inmesin
ol() { adb shell am force-stop $P; adb logcat -c; adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; for i in $(seq 1 30); do sleep 2; adb logcat -d | grep -q "OLCUM" && break; done; echo "$1: $(adb logcat -d | grep -o 'OLCUM.*' | head -1)" | tee -a $S/olcum.txt; adb logcat -d | grep -E "FATAL EXCEPTION|ReactNativeJS.*(Error|error)" | head -5 | cut -c1-240 | tee -a $S/olcum.txt; }
adb install -r /tmp/u.apk; ol "ilk açılış"; sleep 6; adb exec-out screencap -p > $S/magaza.png
ol "ikinci açılış"; adb shell pm clear $P; ol "veriler temizlenince"; adb uninstall $P; adb install -r /tmp/u.apk; ol "silip yükleyince"; cat $S/olcum.txt; true
