// Atılan taşın sağdaki tarafından cezayla kullanılma oranı (botun risk tahminini ayarlamak için)
// node test/kalib.js N · env PEN, MOD
globalThis.BOT_ENV = process.env;
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
GM.H.wait = () => Promise.resolve();
Math.random = () => E.rand();
const N = +process.argv[2] || 50;
const PEN = process.env.PEN || 'herTas';
const pen = { rekor: true, okeyCal: true, gosterge: true, herTas: PEN === 'herTas', yanAc: PEN !== 'yok' };
const T = {};
const ekle = (k, kul, amt) => { const x = T[k] || (T[k] = { n: 0, kul: 0, amt: 0 }); x.n++; if (kul) { x.kul++; x.amt += amt; } };
(async () => {
  for (let k = +(process.env.BAS || 0); k < (+(process.env.BAS || 0)) + N; k++) {
    E.setRng(E.mulberry(7919 * k + 3));
    let G, bek = null;
    const sideSum = P => P.penLog.filter(e => e.k === 'side').reduce((a, e) => a + e.amt, 0);
    const degerlendir = () => {
      if (!bek) return;
      const V = G.players[bek.by], amt = sideSum(V) - bek.pen;
      const alindi = V.discards[V.discards.length - 1] !== bek.t;
      const sag = bek.sag;
      const durum = sag.opened0 ? 'acik_' + sag.kind0 : 'kapali';
      const dk = bek.deck > 12 ? 'D>12' : bek.deck > 6 ? 'D7-12' : 'D0-6';
      const ik = bek.ikiz ? 'eşiÇıkmış' : 'eşiVar';
      const nb = bek.t.n >= 10 ? 'n10+' : bek.t.n >= 6 ? 'n6-9' : 'n1-5';
      ekle(durum, amt > 0, amt); ekle(durum + ' ' + dk, amt > 0, amt); ekle(durum + ' ' + ik, amt > 0, amt); ekle(durum + ' ' + nb, amt > 0, amt);
      bek = null;
    };
    GM.H.turn = (t) => {
      degerlendir();
      const by = (t + 3) % 4, P = G.players[by], tl = P.discards[P.discards.length - 1];
      if (!tl || tl.wild) return;
      if (process.env.KESIF && !G.cfg._deney[by]) return;
      const S = G.players[t];
      bek = { by, t: tl, pen: sideSum(P), deck: G.deck.length, ikiz: GM.ikizCikti(tl), sag: { opened0: S.opened, kind0: S.openKind } };
    };
    GM.H.handEnd = () => { degerlendir(); };
    G = GM.newGame({ mode: process.env.MOD || (k % 2 ? 'katlamali' : 'klasik'), team: false, hands: 1, pen, _deney: [0, 1, 2, 3].map(i => i % 2 === k % 2) }, { allBots: true });
    let s = 0; while (G.phase !== 'over' && s++ < 40000) await new Promise(r => setImmediate(r));
  }
  const out = Object.keys(T).sort().map(k => k.padEnd(28) + ' atış ' + String(T[k].n).padStart(5) + '  cezalı kullanım %' + (100 * T[k].kul / T[k].n).toFixed(1).padStart(5) + '  ort.ceza/atış ' + (T[k].amt / T[k].n).toFixed(1));
  console.log(out.join('\n'));
})();
