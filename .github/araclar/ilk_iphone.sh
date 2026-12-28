# App Store'daki 1.0 (5) sürümünü ilk kez açan iPhone (ilk-acilis.yml). Hız: ortalama 4,5G gibi saniyede 20 megabit.
P=com.kahveusulu.okey101; S=/tmp/s; APP=$(ls -d /tmp/dd/Build/Products/Release-iphonesimulator/*.app | head -1); export PATH=$PATH:$HOME/.maestro/bin MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=180000
. .github/ilk-acilis.txt; du -sk "$APP" | tee $S/bilgi.txt; xcrun simctl list runtimes | grep iOS | tee -a $S/bilgi.txt
R=$(xcrun simctl list runtimes -j | python3 -c "import json,sys;r=[x for x in json.load(sys.stdin)['runtimes'] if x['isAvailable'] and x['platform']=='iOS'];r.sort(key=lambda x:[int(k) for k in x['version'].split('.')]);print(r[-1]['identifier'])")
T=$(xcrun simctl list runtimes -j | python3 -c "import json,sys;r=[x for x in json.load(sys.stdin)['runtimes'] if x['identifier']=='$R'][0];c=[d for d in r['supportedDeviceTypes'] if d['name']=='iPhone 17'] or r['supportedDeviceTypes'];print(c[-1]['identifier'])")
U=$(xcrun simctl create ilk "$T" "$R"); xcrun simctl boot $U; xcrun simctl bootstatus $U -b >/dev/null 2>&1; sleep 10
printf 'appId: com.apple.Preferences\n---\n- launchApp\n' > /tmp/isin.yaml; maestro --device $U test /tmp/isin.yaml > $S/m_isin.txt 2>&1; echo "ısınma $?" | tee -a $S/bilgi.txt; xcrun simctl terminate $U com.apple.Preferences 2>/dev/null
xcrun simctl install $U "$APP"; IF=$(route -n get default | awk '/interface/{print $2}'); ag() { netstat -ibn -I $IF | awk 'NR==2{print $7}'; }
if [ "${HIZ:-20}" != 0 ]; then sudo dnctl pipe 1 config bw ${HIZ:-20}Mbit/s delay 25ms; printf 'dummynet in quick proto tcp from any port 443 to any pipe 1\npass all\n' | sudo pfctl -f - 2>&1 | tail -2 | tee -a $S/bilgi.txt; sudo pfctl -E 2>&1 | tail -1; fi
t0=$(date +%s); (while true; do echo "$(( $(date +%s) - t0 )) $(ag)"; sleep 1; done > $S/ag.txt) & A=$!
xcrun simctl io $U recordVideo --codec h264 --force $S/ilk.mp4 >/dev/null 2>&1 & V=$!; sleep 2; an() { echo "[$(( $(date +%s) - t0 )) sn] $*" | tee -a $S/bilgi.txt; }
an açılış; xcrun simctl launch $U $P
cat > /tmp/a.yaml <<'Y'
appId: com.kahveusulu.okey101
---
- extendedWaitUntil: { visible: "Şimdi güncelle", timeout: 60000 }
- takeScreenshot: 1_guncelleme_penceresi
- tapOn: "Şimdi güncelle"
Y
cat > /tmp/b.yaml <<'Y'
appId: com.kahveusulu.okey101
---
- extendedWaitUntil: { visible: "Oyunu Yeniden Başlat", timeout: 420000 }
- takeScreenshot: 2_indi
- tapOn: "Oyunu Yeniden Başlat"
Y
cat > /tmp/c.yaml <<'Y'
appId: com.kahveusulu.okey101
---
- extendedWaitUntil: { visible: "Misafir Girişi", timeout: 120000 }
- takeScreenshot: 3_giris
Y
for k in a b c; do an "adım $k"; maestro --device $U test /tmp/$k.yaml > $S/m_$k.txt 2>&1; an "adım $k bitti, çıkış $?"; xcrun simctl io $U screenshot $S/son_$k.png >/dev/null 2>&1; done
find ~/.maestro/tests -name "*.png" -exec cp {} $S/ \; 2>/dev/null; sleep 6; kill -INT $V; wait $V 2>/dev/null; kill $A; sudo pfctl -d 2>/dev/null; xcrun simctl spawn $U launchctl list | grep -c "$P" | sed 's/^/açık: /' | tee -a $S/bilgi.txt
xcrun simctl spawn $U log show --last 12m --style compact --predicate "process CONTAINS[c] 'okey' AND (messageType == error OR messageType == fault)" 2>/dev/null | cut -c1-240 | grep -iE "expo|react|updates|crash|exception" | sort | uniq -c | sort -rn | head -30 > $S/kayit.txt; xcrun simctl shutdown $U; true
