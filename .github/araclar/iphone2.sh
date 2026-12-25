# sanal iPhone'larda bir oyuncu gibi: misafir girişi, Hemen Oyna, oyun, ana ekrana dönüp geri gelme (iphone-oyun.yml)
P=com.kahveusulu.okey101; S=/tmp/s; APP=$(ls -d /tmp/dd/Build/Products/Release-iphonesimulator/*.app | head -1); export PATH=$PATH:$HOME/.maestro/bin MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=180000
xcrun simctl list runtimes | grep iOS | tee -a $S/bilgi.txt
tip() { xcrun simctl list runtimes -j | python3 -c "
import json,sys,re
r=[x for x in json.load(sys.stdin)['runtimes'] if x['identifier']=='$2'][0]
c=[d for d in r['supportedDeviceTypes'] if re.search(r'''$1''',d['name'])]
print(c[-1]['identifier'] if c else '')"; }
rt() { xcrun simctl list runtimes -j | python3 -c "
import json,sys
r=[x for x in json.load(sys.stdin)['runtimes'] if x['isAvailable'] and x['platform']=='iOS' and x['version'].startswith('$1')]
r.sort(key=lambda x:[int(k) for k in x['version'].split('.')]);print(r[-1]['identifier'] if r else '')"; }
cat > /tmp/giris.yaml <<'Y'
appId: com.kahveusulu.okey101
---
- extendedWaitUntil: { visible: "Misafir Girişi", timeout: 90000 }
- tapOn: "Misafir Girişi"
- extendedWaitUntil: { visible: "(Geç|Hemen Oyna)", timeout: 60000 }
- runFlow: { when: { visible: "Geç" }, commands: [ { tapOn: "Geç" } ] }
- extendedWaitUntil: { visible: "Hemen Oyna", timeout: 30000 }
Y
cat > /tmp/ayar.yaml <<'Y'
appId: com.kahveusulu.okey101
---
- tapOn: "Ceza/Ödül Bilgisi"
- extendedWaitUntil: { visible: "Anladım", timeout: 15000 }
Y
cat > /tmp/basla.yaml <<'Y'
appId: com.kahveusulu.okey101
---
- runFlow: { when: { visible: "Anladım" }, commands: [ { tapOn: "Anladım" } ] }
- tapOn: "Hemen Oyna"
Y
cat > /tmp/oyna.yaml <<'Y'
appId: com.kahveusulu.okey101
---
- repeat:
    times: 14
    commands:
      - tapOn: { point: "71%,55%" }
      - swipe: { start: "KX%,KY%", end: "95%,61%", duration: 500 }
Y
dene() { # ad, cihaz deseni, iOS sürümü
  R=$(rt "$3"); [ -z "$R" ] && { echo "$1: iOS $3 yok" | tee -a $S/durum.txt; return; }; T=$(tip "$2" "$R"); [ -z "$T" ] && { echo "$1: cihaz yok ($R)" | tee -a $S/durum.txt; return; }
  U=$(xcrun simctl create "oyun-$1" "$T" "$R"); xcrun simctl boot $U; xcrun simctl bootstatus $U -b >/dev/null 2>&1; sleep 10; xcrun simctl install $U "$APP" || { echo "$1: kurulamadı" | tee -a $S/durum.txt; return; }
  n=0; cek() { n=$((n+1)); xcrun simctl io $U screenshot $S/$1_$(printf %02d $n)_$2.png >/dev/null 2>&1; }; ak() { echo "== $1 $2 $(date +%T)" | tee -a $S/durum.txt; maestro --device $U test /tmp/$2.yaml > $S/m_$1_$2.txt 2>&1; echo "$1 $2 çıkış $?" | tee -a $S/durum.txt; }
  xcrun simctl launch $U $P | tee -a $S/durum.txt; sleep 18; cek $1 acilis; ak $1 giris; cek $1 lobi; ak $1 ayar; cek $1 bilgi; ak $1 basla; sleep 4; cek $1 bekleme; sleep 22; cek $1 masa; sleep 12; cek $1 masa2
  for k in 1 2 3 4; do sed "s/KX/$((9+k*11))/; s/KY/$(( k%2==0 ? 77 : 90 ))/" /tmp/oyna.yaml > /tmp/oyna$k.yaml; ak $1 oyna$k; cek $1 oyun$k; if [ $k = 2 ]; then xcrun simctl launch $U com.apple.mobilesafari >/dev/null 2>&1; sleep 10; cek $1 baska_uygulama; xcrun simctl launch $U $P >/dev/null 2>&1; sleep 5; cek $1 geri_donus; fi; done
  sleep 20; cek $1 son; xcrun simctl spawn $U launchctl list | grep -c "$P" | sed "s/^/$1 açık: /" | tee -a $S/durum.txt
  xcrun simctl spawn $U log show --last 15m --style compact --predicate "process CONTAINS[c] 'okey' AND (messageType == error OR messageType == fault)" 2>/dev/null | cut -c1-240 | grep -iE "expo|react|crash|exception|terminat" | sort | uniq -c | sort -rn | head -30 > $S/$1_kayit.txt; xcrun simctl shutdown $U
}
dene se '^iPhone SE' 26
dene i17 '^iPhone 17$' 26
dene eski '^iPhone (8|SE \(2nd|SE \(3rd|11)' "${ESKI_IOS:-17}"
ls ~/Library/Logs/DiagnosticReports 2>/dev/null | grep -i "okey\|kahve" | tee -a $S/durum.txt; for f in ~/Library/Logs/DiagnosticReports/*[Kk]ahve*.ips; do [ -f "$f" ] && head -c 6000 "$f" > "$S/$(basename "$f").txt"; done; cat $S/durum.txt; true
