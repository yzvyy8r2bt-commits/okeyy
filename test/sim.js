globalThis.BOT_ENV = { ILERI_SEYREK: 1 };   // ileri bakış her 8 turda bir (test hızı)
// Test robotu 1: dört bot binlerce el oynar, her hamleden sonra kurallar kontrol edilir.
// Kullanım: node test/sim.js [oyunSayısı] [tohum]
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
GM.H.wait = () => Promise.resolve();
const errs = [];
process.on('unhandledRejection', e => errs.push('HATA: ' + (e && e.message) + '\n' + String(e && e.stack).split('\n').slice(1, 4).join('\n')));
const N = +process.argv[2] || 300, SEED = +process.argv[3] || 1;
const fails = []; let hands = 0, turns = 0, finishes = 0, draws = 0;
const PENS = ['rekor', 'okeyCal', 'herTas', 'yanAc', 'gosterge'];

const { check } = require('./lib');
async function playGame(k) {
  const cfg = {
    mode: k % 2 ? 'katlamali' : 'klasik', team: k % 3 === 0, hands: [1, 2, 4][k % 3],
    hard: false, pen: Object.fromEntries(PENS.map((p, j) => [p, ((k >> j) & 1) === 0])),
  };
  E.setRng(E.mulberry(SEED * 100003 + k));
  const G = GM.newGame(cfg, { allBots: true });
  const ctx = () => `oyun ${k} el ${G.handNo + 1} tur ${G.turnNo} ${JSON.stringify(cfg)}`;
  let bad = null, turnN = 0;
  GM.H.turn = () => { turnN++; if (!bad) { const b = check(G); if (b) bad = b + ' · ' + ctx(); } };
  for (let h = 0; h < 20 && !G.finished; h++) {
    turnN = 0;
    let spins = 0;
    while (G.phase !== 'over') {
      await new Promise(r => setImmediate(r));
      if (++spins > 20000 || turnN > 500) { fails.push('el bitmedi (takıldı) · ' + ctx()); return; }
      if (bad) { fails.push(bad); return; }
      if (errs.length) { fails.push(errs.shift() + ' · ' + ctx()); return; }
    }
    const b2 = check(G); if (b2) { fails.push(b2 + ' (el sonu) · ' + ctx()); return; }
    turns += turnN; hands++;
    const last = G.hands[G.hands.length - 1];
    if (last && !last.draw) finishes++; else draws++;
    GM.nextHand();
  }
  if (!G.finished) fails.push('oyun bitmedi · ' + ctx());
}
(async () => {
  // bot sırası kendi kendine akmasın: her hamleyi biz yürütüyoruz
  for (let k = 0; k < N; k++) await playGame(k);
  console.log(`${N} oyun, ${hands} el, ${turns} hamle · biten el ${finishes}, taşı biten ${draws}`);
  const uniq = [...new Set(fails.map(f => f.split(' · ')[0]))];
  console.log(fails.length ? `SORUN: ${fails.length} (${uniq.length} çeşit)` : 'SORUN YOK');
  uniq.slice(0, 15).forEach(u => console.log(' - ' + fails.find(f => f.startsWith(u))));
  process.exitCode = fails.length ? 1 : 0;
})();
