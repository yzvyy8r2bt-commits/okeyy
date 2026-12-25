# sanal Android'de çalışır (sanal-oyun.yml): yeni oyuncu gibi girer, pencereleri gezer, bir el oynar; hata/donma/bellek kaydeder
P=com.kahveusulu.okey101; S=/tmp/s; mkdir -p $S; export PATH=$PATH:$HOME/.maestro/bin MAESTRO_CLI_NO_ANALYTICS=1
adb shell getprop ro.build.version.release | tee $S/durum.txt; adb shell wm size | tee -a $S/durum.txt; adb shell wm density | tee -a $S/durum.txt; adb shell cat /proc/meminfo | head -2 | tee -a $S/durum.txt
adb install -r /tmp/u.apk || { echo KURULAMADI | tee -a $S/durum.txt; }
# sanal telefonun kendi uygulamaları (Mesajlar vb.) çöküp "durdu" penceresi açıyor: kapat ki oyunun önüne geçmesin
for q in com.google.android.apps.messaging com.google.android.gm com.google.android.googlequicksearchbox com.google.android.apps.photos com.google.android.youtube com.google.android.music com.google.android.videos com.google.android.apps.maps com.google.android.calendar com.google.android.apps.tachyon com.google.android.talk; do adb shell pm disable-user --user 0 $q >/dev/null 2>&1; done
adb shell settings put global hide_error_dialogs 1; adb shell settings put secure immersive_mode_confirmations confirmed; adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1; adb shell input keyevent 3; sleep 2
adb logcat -G 8M; adb logcat -c; cd $S; adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 2>&1 | tail -2 | tee -a $S/durum.txt; sleep 6; adb exec-out screencap -p > $S/film.png; adb shell pidof $P | tee -a $S/durum.txt; adb shell ps 2>/dev/null | grep -i kahveusulu | tee -a $S/durum.txt
case "$CIHAZ" in
  uzun) E="-e DECK=72%,55% -e YENI=44%,89% -e HEDEF=39%,89% -e KUPA=88%,6% -e HEDIYE=92%,6% -e AYAR=97%,6% -e CIP=82%,6% -e PROFIL=9%,6% -e ARKADAS=19%,94% -e TAS1=12%,75% -e TAS2=23%,75% -e AT=95%,60%";;
  *) E="-e DECK=62%,61% -e YENI=41%,90% -e HEDEF=37%,90% -e KUPA=79%,5% -e HEDIYE=84%,5% -e AYAR=89%,5% -e CIP=68%,5% -e PROFIL=9%,5% -e ARKADAS=13%,95% -e TAS1=13%,78% -e TAS2=22%,78% -e AT=87%,64%";;
esac
mkdir -p /tmp/akis; cp "$GITHUB_WORKSPACE"/.github/maestro/*.yaml /tmp/akis/; for kv in ${E//-e /}; do sed -i "s#\${${kv%%=*}}#${kv#*=}#g" /tmp/akis/*.yaml; done; grep -c '\${' /tmp/akis/*.yaml | tee -a $S/durum.txt
adim() { adb shell dumpsys gfxinfo $P reset >/dev/null 2>&1; echo "== $1"; maestro test /tmp/akis/$1.yaml > /tmp/m_$1.txt 2>&1; echo "$1 çıkış $?" | tee -a $S/durum.txt; sed 's/\x1b\[[0-9;]*[A-Za-z]//g' /tmp/m_$1.txt | tr '\r' '\n' | grep -E "COMPLETED|FAILED|WARNED|SKIPPED|Assertion|Element|not found|Exception" | sort -u | tail -40 >> $S/adimlar.txt
  cp /tmp/m_$1.txt $S/kayit_$1.txt; find ~/.maestro/tests -name '*.png' -newer /tmp/basla | while read f; do cp "$f" "$S/$(basename "$f")"; done
  adb exec-out screencap -p > $S/son_$1.png; echo "-- $1 akıcılık" >> $S/durum.txt; adb shell dumpsys gfxinfo $P | grep -E "Total frames|Janky frames:|50th|90th|95th|99th" >> $S/durum.txt; adb shell dumpsys meminfo $P | grep -E "TOTAL PSS|TOTAL:|TOTAL " | head -1 >> $S/durum.txt; adb shell pidof $P >> $S/durum.txt || echo "UYGULAMA KAPALI" >> $S/durum.txt; }
touch /tmp/basla; adim giris; adim gez; adim oyna
adb logcat -d > /tmp/log.txt
grep -E "FATAL EXCEPTION|AndroidRuntime: (FATAL|java|Caused|Process)|ReactNativeJS|ExpoVideo|libc.*Fatal|ANR in|lowmemorykiller.*okey|OutOfMemory" /tmp/log.txt | grep -v "Calling main entry\|Shutting down VM\|VM exiting" | cut -c1-260 | sort | uniq -c | sort -rn | head -60 > $S/hatalar.txt
echo "çökme: $(grep -c 'FATAL EXCEPTION' /tmp/log.txt) · donma: $(grep -c 'ANR in com.kahveusulu' /tmp/log.txt)" | tee -a $S/durum.txt
cat $S/durum.txt $S/adimlar.txt $S/hatalar.txt; true
