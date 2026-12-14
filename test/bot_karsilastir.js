// Karşılaştırma: yeni taş atma mantığı (0 ve 2. koltuk) ile eski mantık (1 ve 3) aynı masada.
// Tek oyunlar, karışık cezalar; toplam puan (düşük iyi) ve yenen yandan/her taş cezası karşılaştırılır.
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
GM.H.wait = () => Promise.resolve();
const N = +process.argv[2] || 200;
const PENS = ['rekor', 'okeyCal', 'herTas', 'yanAc', 'gosterge'];
(async () => {
  const top = [0, 0], ceza = [0, 0]; let el = 0;
  for (let k = 0; k < N; k++) {
    const yeniCift = k % 2 === 0;   // yarısında koltuklar yer değiştirir
    const eski = yeniCift ? [false, true, false, true] : [true, false, true, false];
    const cfg = { mode: k % 4 < 2 ? 'katlamali' : 'klasik', team: !!process.env.ESLI && k % 2 === 1, hands: 1, hard: false, pen: Object.fromEntries(PENS.map((p, j) => [p, j === 2 || j === 3 ? true : ((k >> j) & 1) === 0])), [process.env.KARS === 'donme' ? '_donmez' : '_bot2']: eski };
    E.setRng(E.mulberry(7919 * k + 3));
    const G = GM.newGame(cfg, { allBots: true });
    let spins = 0;
    while (G.phase !== 'over' && spins++ < 30000) await new Promise(r => setImmediate(r));
    if (G.phase !== 'over') continue;
    const pl = G.players.map(p => (p.penLog || []).filter(e => e.k === 'side').reduce((a, e) => a + e.amt, 0));
    if (!G.hands.length) continue;   // el sayılmadı
    GM.nextHand();
    const G2 = GM.getG(); if (!G2.finished) continue;
    el++;
    for (let i = 0; i < 4; i++) {
      const g = eski[i] ? 1 : 0;
      top[g] += G2.totals[i];
      ceza[g] += pl[i];
    }
  }
  console.log('el', el, '· YENİ toplam puan', top[0], 'yan/her taş cezası', ceza[0], '· ESKİ toplam puan', top[1], 'yan/her taş cezası', ceza[1]);
})();
