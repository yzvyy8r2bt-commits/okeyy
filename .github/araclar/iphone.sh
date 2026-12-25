# sanal iPhone'larda çalışır (iphone-deneme.yml)
P=com.kahveusulu.okey101; S=/tmp/s; APP=$(ls -d /tmp/dd/Build/Products/Release-iphonesimulator/*.app | head -1)
xcrun simctl list runtimes | tee -a $S/bilgi.txt; xcrun simctl list devicetypes | grep -E "iPhone (17|16|SE)|iPad (Air|\(A16)" >> $S/bilgi.txt
RT=$(xcrun simctl list runtimes -j | python3 -c "import json,sys;r=[x for x in json.load(sys.stdin)['runtimes'] if x['isAvailable'] and x['platform']=='iOS'];r.sort(key=lambda x:[int(k) for k in x['version'].split('.')]);print(r[-1]['identifier'])")
tip() { xcrun simctl list runtimes -j | python3 -c "
import json,sys,re
r=[x for x in json.load(sys.stdin)['runtimes'] if x['identifier']=='$RT'][0]
c=[d for d in r['supportedDeviceTypes'] if re.search(r'''$1''',d['name'])]
print(c[-1]['identifier'] if c else '')"; }
dene() { # $1 ad, $2 cihaz tipi deseni
  T=$(tip "$2"); [ -z "$T" ] && { echo "$1: cihaz yok" | tee -a $S/durum.txt; return; }
  U=$(xcrun simctl create "dene-$1" "$T" "$RT"); xcrun simctl boot $U; xcrun simctl bootstatus $U -b >/dev/null 2>&1; sleep 8
  xcrun simctl install $U "$APP" || { echo "$1: kurulamadı" | tee -a $S/durum.txt; return; }
  for k in ilk ikinci; do
    xcrun simctl io $U recordVideo --codec h264 --force $S/$1_$k.mp4 >/dev/null 2>&1 & R=$!; sleep 2
    xcrun simctl launch $U $P 2>&1 | tee -a $S/durum.txt; sleep 16
    kill -INT $R; wait $R 2>/dev/null
    xcrun simctl io $U screenshot $S/$1_${k}_son.png >/dev/null 2>&1
    echo "$1 $k $T: $(xcrun simctl spawn $U launchctl list | grep -c "$P") açık" | tee -a $S/durum.txt
    xcrun simctl terminate $U $P 2>/dev/null; sleep 2
  done
  xcrun simctl spawn $U log show --last 3m --style compact --predicate "process CONTAINS[c] 'okey' AND (messageType == error OR messageType == fault)" 2>/dev/null | cut -c1-240 | grep -iE "expo|react|video|crash|exception|updates|AVAudio" | sort | uniq -c | sort -rn | head -40 > $S/$1_kayit.txt
  xcrun simctl shutdown $U
}
dene i17 '^iPhone 17$'
dene se '^iPhone SE'
dene ipad '^iPad Air 11'
ls ~/Library/Logs/DiagnosticReports 2>/dev/null | tee -a $S/durum.txt
for f in ~/Library/Logs/DiagnosticReports/*.ips; do [ -f "$f" ] && head -c 6000 "$f" > "$S/$(basename "$f").txt"; done
cat $S/durum.txt; true
