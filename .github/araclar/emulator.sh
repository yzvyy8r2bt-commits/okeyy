P=com.kahveusulu.okey101; S=/tmp/s
adb shell svc wifi disable; adb shell svc data disable; adb shell settings put secure immersive_mode_confirmations confirmed; sleep 2   # internet yok: canlı güncelleme inmesin
ol() { adb shell am force-stop $P; adb logcat -c; sleep 2; adb shell am start -W -n $(adb shell cmd package resolve-activity --brief $P | tail -1) | grep -E 'Status|Error' ; for i in $(seq 1 30); do sleep 2; adb logcat -d | grep -q "OLCUM" && break; done; echo "$1: $(adb logcat -d | grep -o 'OLCUM.*' | head -1)" | tee -a $S/olcum.txt; adb logcat -d | grep -E "FATAL EXCEPTION|ReactNativeJS.*(Error|error)" | head -5 | cut -c1-240 | tee -a $S/olcum.txt; }
adb install -r /tmp/u.apk; ol "ilk açılış"; sleep 6; adb exec-out screencap -p > $S/magaza.png
ol "ikinci açılış"; ol "üçüncü açılış"; sleep 4; adb exec-out screencap -p > $S/magaza2.png; adb shell pm clear $P; ol "veriler temizlenince"; adb uninstall $P; adb install -r /tmp/u.apk; ol "silip yükleyince"; cat $S/olcum.txt; true
