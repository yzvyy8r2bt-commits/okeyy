#!/bin/bash
# hazir dalındaki uygulamanın web derlemesini GitHub'da yaptırır (yalnız "deneme" dalı; canlıya gitmez), /home/claude/denet/$1 içine indirir
set -e
HEDEF=${1:-web}; cd /home/claude/okeyy
[ -d /home/claude/deneme ] || git worktree add -q -B deneme /home/claude/deneme hazir
cd /home/claude/deneme && git reset -q --hard hazir && git clean -qfd
cat > .github/workflows/magaza-resimleri.yml <<'Y'
name: "Mağaza resimleri"
on: { workflow_dispatch: {} }
jobs:
  cek:
    runs-on: ubuntu-latest
    permissions: { contents: write }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - name: Web sürümünü hazırla (yalnız deneme)
        working-directory: mobil
        run: |
          if [ ! -f package-lock.json ]; then
            export npm_config_before=2026-12-23T10:00:00Z
            npm install
            npx expo install --fix || true
            node -e "
              const fs=require('fs'),p=JSON.parse(fs.readFileSync('package.json'));
              for(const k in p.dependencies) p.dependencies[k]=JSON.parse(fs.readFileSync('node_modules/'+k+'/package.json')).version;
              fs.writeFileSync('package.json',JSON.stringify(p,null,2)+'\\n');"
            rm -rf node_modules package-lock.json && npm install && npx expo install --check || true
            mkdir -p /tmp/kilit && cp package.json package-lock.json /tmp/kilit/
            unset npm_config_before
          else
            npm ci
          fi
          npx expo install react-native-web @expo/metro-runtime
          npm i --no-save react-dom@$(node -p "require('react/package.json').version")
          npx expo export -p web --no-minify --output-dir ../web-out
          [ -d /tmp/kilit ] && cp -r /tmp/kilit ../web-out/kilit || true
      - name: Sonucu dala yaz
        run: |
          cd web-out && git init -q && git checkout -q -b magaza-sonuc && git add -A -f
          git -c user.name=robot -c user.email=robot@example.com commit -qm "web ${{ github.sha }}"
          git push -q -f "https://x-access-token:${{ github.token }}@github.com/${{ github.repository }}.git" magaza-sonuc
Y
cat > mobil/src/reklam.web.js <<'Y'
// yalnız web denemesi: reklam kütüphanesi web'de derlenmiyor
export const reklamVar = () => false;
export const baslat = async () => false;
export const izlet = async () => 'yok';
export const izinGerek = () => false;
export const izinPenceresi = async () => false;
Y
git add -A && git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -q -m "deneme: yalnız web derlemesi (canlıya gitmez)

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
git -c push.negotiate=true push -q -f origin deneme 2>/dev/null
SHA=$(git rev-parse HEAD); sleep 2
gh api -X POST repos/yzvyy8r2bt-commits/okeyy/actions/workflows/magaza-resimleri.yml/dispatches -f ref=deneme
for i in $(seq 1 12); do sleep 4; ID=$(gh run list -R yzvyy8r2bt-commits/okeyy --workflow magaza-resimleri.yml -L 5 --json databaseId,headSha -q ".[] | select(.headSha==\"$SHA\") | .databaseId" | head -1); [ -n "$ID" ] && break; done
echo "çalışma $ID"
for i in $(seq 1 60); do S=$(gh run view $ID -R yzvyy8r2bt-commits/okeyy --json status,conclusion -q '.status+" "+.conclusion'); case "$S" in completed*) break;; esac; sleep 8; done
echo "$S"; [ "$S" = "completed success" ] || { gh run view $ID -R yzvyy8r2bt-commits/okeyy --log-failed | tail -25 | cut -c1-220; exit 1; }
cd /home/claude/okeyy && git fetch -q -f origin magaza-sonuc:refs/remotes/origin/magaza-sonuc && git log -1 --format=%s origin/magaza-sonuc
rm -rf /home/claude/denet/$HEDEF && mkdir -p /home/claude/denet/$HEDEF && git archive origin/magaza-sonuc | tar x -C /home/claude/denet/$HEDEF && ls /home/claude/denet/$HEDEF && echo HAZIR
