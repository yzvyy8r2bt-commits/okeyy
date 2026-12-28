# Google Play'deki paketi ilk kez açan Android (ilk-acilis.yml). Hız: ortalama 4,5G gibi saniyede 20 megabit.
P=com.kahveusulu.okey101; S=/tmp/s; export PATH=$PATH:$HOME/.maestro/bin MAESTRO_CLI_NO_ANALYTICS=1; . .github/ilk-acilis.txt
for q in com.google.android.apps.messaging com.google.android.gm com.google.android.googlequicksearchbox com.google.android.apps.photos com.google.android.youtube com.google.android.apps.maps com.google.android.calendar; do adb shell pm disable-user --user 0 $q >/dev/null 2>&1; done
adb shell settings put secure immersive_mode_confirmations confirmed; adb install -r /tmp/u.apk >/dev/null || echo KURULAMADI
printf 'appId: com.android.settings\n---\n- launchApp\n' > /tmp/isin.yaml; maestro test /tmp/isin.yaml > $S/m_isin.txt 2>&1; echo "ısınma $?" | tee $S/bilgi.txt; adb shell am force-stop com.android.settings; adb shell input keyevent 3; sleep 3; adb logcat -c
if [ "${HIZ:-20}" != 0 ]; then E=$(ip route | awk '/default/{print $5; exit}'); sudo tc qdisc add dev $E handle ffff: ingress && sudo tc filter add dev $E parent ffff: protocol ip prio 50 u32 match ip src 0.0.0.0/0 police rate ${HIZ:-20}mbit burst 400k drop flowid :1 && echo "hız ${HIZ:-20} mbit" | tee -a $S/bilgi.txt; fi
ag() { adb shell cat /proc/net/dev | awk '/eth0|wlan0|radio0/{s+=$2} END{print s}'; }
t0=$(date +%s); an() { echo "[$(( $(date +%s) - t0 )) sn] $*" | tee -a $S/bilgi.txt; }
(while true; do echo "$(( $(date +%s) - t0 )) $(ag)"; sleep 1; done > $S/ag.txt) & A=$!
(adb shell screenrecord --time-limit 175 --size 1200x540 --bit-rate 3000000 /sdcard/1.mp4) & sleep 2
an açılış; adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
cat > /tmp/a.yaml <<'Y'
appId: com.kahveusulu.okey101
---
- extendedWaitUntil: { visible: "Şimdi güncelle", timeout: 60000 }
- takeScreenshot: /tmp/s/1_guncelleme_penceresi
- tapOn: "Şimdi güncelle"
Y
cat > /tmp/c.yaml <<'Y'
appId: com.kahveusulu.okey101
---
- extendedWaitUntil: { visible: "Misafir Girişi", timeout: 150000 }
- takeScreenshot: /tmp/s/3_giris
Y
for k in a c; do an "adım $k"; maestro test /tmp/$k.yaml > $S/m_$k.txt 2>&1; an "adım $k bitti, çıkış $?"; adb exec-out screencap -p > $S/son_$k.png; done; sleep 4; kill $A
adb shell pkill -2 screenrecord; sleep 3; adb pull /sdcard/1.mp4 $S/ilk.mp4 >/dev/null 2>&1; adb logcat -d | grep -E "FATAL|ReactNativeJS|expo.modules.updates|dev.expo.updates|ANR in" | cut -c1-240 | cut -c20- | sort | uniq -c | sort -rn | head -40 > $S/kayit.txt; cat $S/bilgi.txt; true
