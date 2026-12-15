globalThis.BOT_ENV = { ILERI_SEYREK: 1 };   // ileri bakış her 8 turda bir (test hızı)
// Test: oyun sürerken masadan kalkan oyuncunun yerine bot geçer (sunucudaki kalk işleminin aynısı).
// Her hamleden önce durum JSON'a çevrilip geri yüklenir. Takılma, taş kaybı, hata arar.
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
const { check } = require('./lib');
const G = () => GM.getG();
const never = () => new Promise(() => {});
function kalk(k) {
  GM.importState(GM.exportState());
  const g = G(), P = g.players[k], ad = P.name + ' (Bot)';
  if (g.turn === k && g.phase !== 'over') { GM.setMe(k); if (P.pend || (P.sideTile && !P.sideUsed)) GM.hRegather(); if (P.sideTile && !P.sideUsed) GM.hReturnSide(); }
  if (P.human) { P.hand = (P.slots || []).filter(Boolean); P.slots = null; }
  P.human = false; P.bot = true; P.name = ad;
  g.cfg.humans = g.cfg.humans.slice(); g.cfg.humans[k] = false; g.cfg.names = g.cfg.names.slice(); g.cfg.names[k] = ad;
}
async function botOyna() {
  GM.importState(GM.exportState());
  const g = G(); g.cfg.speed = 'fast'; GM.H.wait = () => Promise.resolve();
  await GM.botTurn(g.turn); GM.H.wait = never; G().cfg.speed = 'normal';
}
function insan(seat) {
  GM.importState(GM.exportState()); GM.setMe(seat);
  const P = G().players[seat];
  if (G().phase === 'draw') GM.hDraw('deck');
  if (G().phase !== 'discard' || G().turn !== seat) return;
  for (const t of P.slots.filter(Boolean)) { const r = GM.hDiscard(t.id); if (!r || r.ok !== false) return; }
}
(async () => {
  GM.H.wait = never;
  let oyun = 0, el = 0, botTur = 0;
  for (let k = 0; k < 40; k++) {
    E.setRng(E.mulberry(100 + k));
    GM.newGame({ humans: k % 5 === 1 ? [true, false, false, false] : [true, true, true, true], names: ['Ali', 'Veli', 'Can', 'Cem'], hands: [1, 2, 4][k % 3], mode: k % 2 ? 'katlamali' : 'klasik', team: k % 4 === 0, speed: 'normal' });
    let n = 0; const kalkan = [k % 4, (k + 2) % 4];
    while (!G().finished && n < 4000) {
      n++;
      if (n === 7 + (k % 5)) kalk(kalkan[0]);
      if (n === 60 && k % 2) kalk(kalkan[1]);
      const g = G();
      if (g.phase === 'over') { el++; GM.importState(GM.exportState()); GM.nextHand(); continue; }
      if (g.players[g.turn].bot) { botTur++; await botOyna(); } else insan(g.turn);
      const b = check(G()); if (b) { console.log('HATA oyun', k, 'adım', n, b); process.exit(1); }
    }
    if (!G().finished) { console.log('TAKILDI oyun', k); process.exit(1); }
    if (!G().players[kalkan[0]].bot || !G().players[kalkan[0]].name.endsWith('(Bot)')) { console.log('BOT KALMADI', k); process.exit(1); }
    oyun++;
  }
  console.log('oyun', oyun, 'el', el, 'bot turu', botTur);
  console.log('KALKMA TESTİ SORUNSUZ');
})();
