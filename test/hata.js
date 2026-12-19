// Bot "saçma hata" avcısı: botların son sıralarında kaçırdıkları bariz hamleleri sayar.
//  - açabilirdi: son sırasında eli açılabilir durumdaydı ama açmadı (202 yedi)
//  - işleyebilirdi: el açıkken son sırasından sonra elinde masaya işlenebilecek taş kaldı (o taşların puanı boşa yazıldı)
// node test/hata.js N  ·  env MOD, PEN, TEAM, BAS
globalThis.BOT_ENV = process.env;
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
GM.H.wait = () => Promise.resolve();
Math.random = () => E.rand();
const N = +process.argv[2] || 100;
const PEN = process.env.PEN || 'herTas';
const pen = { rekor: true, okeyCal: true, gosterge: true, herTas: PEN === 'herTas', yanAc: PEN !== 'yok' };
const S = { el: 0, ciftBozdu: 0, ciftBozduCiftci: 0, kacanAcis: 0, kacanAcisCift: 0, perVardi: 0, ciftVardi: 0, sonSira: 0, acabilirdi: 0, acabilirdiCift: 0, isleyebilirdi: 0, islePuan: 0, ornek: [] };
(async () => {
  const bas = +(process.env.BAS || 0);
  for (let k = bas; k < bas + N; k++) {
    const cfg = { mode: process.env.MOD || (k % 2 ? 'katlamali' : 'klasik'), team: !!process.env.TEAM, hands: 1, hard: false, pen };
    E.setRng(E.mulberry(7919 * k + 3));
    let G;
    const bak = (i) => {
      const P = G.players[i];
      S.sonSira++;
      const last = P.discards[P.discards.length - 1];
      if (!P.opened) {
        const h = P.hand.concat(last ? [last] : []);
        const sv = E.bestSeries(h).value, pc = E.bestPairs(h).pairs.length;
        if (sv >= GM.seriesNeed(i)) { S.acabilirdi++; if (S.ornek.length < 8) S.ornek.push('k=' + k + ' ' + P.name + ' seri ' + sv + ' gereken ' + GM.seriesNeed(i) + ' deste ' + G.deck.length + ' el: ' + h.map(E.tileName).join(',')); }
        else if (pc >= GM.pairsNeed(i)) { S.acabilirdiCift++; if (S.ornek.length < 8) S.ornek.push('k=' + k + ' ' + P.name + ' çift ' + pc + ' deste ' + G.deck.length); }
      } else {
        if (P.openKind === 'seri') { const bs = E.bestSeries(P.hand); if (bs.melds.length) { S.perVardi++; if (S.ornek.length < 14) S.ornek.push('k=' + k + ' ' + P.name + ' elde per: ' + bs.melds.map(m => m.items.map(x => E.tileName(x.t)).join('-')).join(' | ') + ' el ' + P.hand.length + ' deste ' + G.deck.length); } }
        else { const bp = E.bestPairs(P.hand.filter(t => !t.wild)); if (bp.pairs.length) { S.ciftVardi++; if (S.ornek.length < 14) S.ornek.push('k=' + k + ' ' + P.name + ' elde çift: ' + bp.pairs.map(p => p.map(E.tileName).join('+')).join(' | ') + ' deste ' + G.deck.length); } }
        const isl = P.hand.filter(t => G.table.some(m => m.kind === 'series' && GM.extOpts(P, m, t)));
        if (isl.length) { S.isleyebilirdi++; S.islePuan += isl.reduce((a, t) => a + (t.wild ? 101 : t.n), 0); if (S.ornek.length < 12) S.ornek.push('k=' + k + ' ' + P.name + ' işlemedi: ' + isl.map(E.tileName).join(',') + ' deste ' + G.deck.length); }
      }
    };
    GM.H.turn = (t) => {
      const p = (t + 3) % 4; if (G.deck.length <= 3) bak(p);
      { const R = G.players[p], d = R.discards[R.discards.length - 1];
        if (d && !d.wild && (!R.opened || R.openKind === 'cift') && R.hand.some(x => !x.wild && x.c === d.c && x.n === d.n)) {
          const pc = E.bestPairs(R.hand.concat([d])).pairs.length;
          if (R.openKind === 'cift' || pc >= 4) { S.ciftBozdu++; if (R.openKind === 'cift') S.ciftBozduCiftci++; if (S.ornek.length < 25) S.ornek.push('k=' + k + ' ' + R.name + ' ÇİFT BOZDU ' + E.tileName(d) + ' çift sayısı ' + pc + (R.opened ? ' (çift açık)' : '') + ' T' + G.turnNo); }
        } }
      const Q = G.players[t];
      if (!Q.opened && G.turnNo > 4 && !Q._ac) {
        const sv = E.bestSeries(Q.hand).value, pc = E.bestPairs(Q.hand).pairs.length;
        if (sv >= GM.seriesNeed(t)) Q._ac = 'seri ' + sv + '/' + GM.seriesNeed(t) + ' T' + G.turnNo + ' deste ' + G.deck.length;
        else if (pc >= GM.pairsNeed(t)) Q._ac = 'çift ' + pc + '/' + GM.pairsNeed(t) + ' T' + G.turnNo + ' deste ' + G.deck.length;
      }
    };
    GM.H.handEnd = (rec) => { if (rec.draw && !rec.void) bak((G.turn + 3) % 4); };
    G = GM.newGame(cfg, { allBots: true });
    let spins = 0;
    while (G.phase !== 'over' && spins++ < 40000) await new Promise(r => setImmediate(r));
    for (const Q of G.players) if (!Q.opened && Q._ac) { if (Q._ac.startsWith('çift')) S.kacanAcisCift++; else S.kacanAcis++; if (S.ornek.length < 20) S.ornek.push('k=' + k + ' ' + Q.name + ' AÇMADI ama açabilirdi: ' + Q._ac); }
    S.el++;
  }
  console.log(JSON.stringify(S, null, 1));
})();
