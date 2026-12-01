// Oyun motorunu (engine.js + game.js) sunucu için tek bir ES modülüne çevirir.
// Kullanım: node sunucu/paketle.js  → supabase/functions/oyun/motor.js
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, '../mobil/src', f), 'utf8');
const strip = s => s
  .replace(/^'use strict';\s*/m, '')
  .replace(/^if \(typeof module !== 'undefined' && module\.exports\) \{ Object\.assign\(globalThis, require\('\.\/engine'\)\); \}\s*$/m, '')
  .replace(/\nif \(typeof module !== 'undefined' && module\.exports\) \{\n  module\.exports = \{[\s\S]*?\};\n\}\s*$/, '\n');
const eng = strip(src('engine.js')), game = strip(src('game.js'));
const own = f => fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/\nif \(typeof module !== 'undefined' && module\.exports\) module\.exports = \{[^\n]*\};\s*$/, '\n');
const gor = own('gorunum.js'), kur = own('kurallar.js');
if (/module\.exports/.test(eng + game + gor + kur)) throw new Error('module.exports temizlenemedi');
if (/module\.exports/.test(gor + kur)) throw new Error('module.exports temizlenemedi (gorunum/kurallar)');
const out = `// OTOMATİK ÜRETİLDİ (sunucu/paketle.js) — elle değiştirme. Kaynak: mobil/src/engine.js + game.js
${eng}
${game}
${gor}
${kur}
export { viewFor, eventFor, SALONS, START_CHIPS, DAILY_STREAK, TURN_SEC, HAND_GAP_SEC, payouts, cleanCfg, H, everOpened, setMe, exportState, importState, newGame, nextHand, setRng, mulberry, handOf, seriesNeed, pairsNeed, tileName, isGostTwin, canAnnounce, announceGost, canPairLay,
  hDraw, hOpen, hProcess, hSwap, hProcessPairs, hProcessAll, hLay, hRegather, hReturnSide, hDiscard, hArrange, hMove, hInsert, scoreHand };
export const getG = () => G;
`;
const dst = path.join(__dirname, '../supabase/functions/oyun/motor.js');
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.writeFileSync(dst, out);
console.log('motor.js yazıldı:', out.length, 'bayt');
