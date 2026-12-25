# sanal iPhone'da robotlu derlemeyi açar, 2,5 sn'de bir ekran görüntüsü alır; ortada başka uygulamaya geçip döner
P=com.kahveusulu.okey101; S=/tmp/s; mkdir -p $S; D=$S/durum.txt
xcrun simctl list runtimes | grep iOS | tee $D
RT=$(xcrun simctl list runtimes -j | python3 -c "
import json,sys
r=[x for x in json.load(sys.stdin)['runtimes'] if x['isAvailable'] and x['platform']=='iOS' and x['version'].startswith('$IOS')]
r.sort(key=lambda x:[int(k) for k in x['version'].split('.')]);print(r[-1]['identifier'] if r else '')")
[ -z "$RT" ] && { echo "iOS $IOS yok" | tee -a $D; exit 0; }
TP=$(xcrun simctl list runtimes -j | python3 -c "
import json,sys,re
r=[x for x in json.load(sys.stdin)['runtimes'] if x['identifier']=='$RT'][0]
c=[d for d in r['supportedDeviceTypes'] if re.search(r'''$TIP''',d['name'])];print(c[-1]['identifier'] if c else '')")
echo "$AD $RT $TP" | tee -a $D; [ -z "$TP" ] && exit 0
U=$(xcrun simctl create tur "$TP" "$RT"); xcrun simctl boot $U; xcrun simctl bootstatus $U -b >/dev/null 2>&1; sleep 15
xcrun simctl install $U /tmp/app/*.app || { echo KURULAMADI | tee -a $D; exit 0; }
(xcrun simctl spawn $U log stream --style compact --predicate 'eventMessage CONTAINS "ROBOT" OR (process CONTAINS[c] "kahve" AND messageType == fault)' > $S/robot.txt 2>/dev/null &) ; t0=$(date +%s); xcrun simctl launch $U $P | tee -a $D; n=0; gitti=0
while [ $(( $(date +%s) - t0 )) -lt ${SURE:-330} ]; do n=$((n+1)); g=$(( $(date +%s) - t0 )); xcrun simctl io $U screenshot --type=jpeg $S/$(printf %03d $n)_$(printf %03d $g).jpg >/dev/null 2>&1; sips -Z 1100 $S/$(printf %03d $n)_*.jpg >/dev/null 2>&1
  if [ $gitti = 0 ] && [ $g -gt 200 ]; then gitti=1; xcrun simctl launch $U com.apple.mobilesafari >/dev/null 2>&1; sleep 9; xcrun simctl launch $U $P | sed 's/^/geri dönüş /' | tee -a $D; fi; sleep 1.4; done
xcrun simctl spawn $U launchctl list | grep -c "$P" | sed 's/^/açık: /' | tee -a $D; ls ~/Library/Logs/DiagnosticReports 2>/dev/null | grep -i "kahve\|okey" | tee -a $D; for f in ~/Library/Logs/DiagnosticReports/*[Kk]ahve*.ips; do [ -f "$f" ] && head -c 5000 "$f" > "$S/$(basename "$f").txt"; done; grep -a ROBOT $S/robot.txt | cut -c1-200 | tail -30; true
