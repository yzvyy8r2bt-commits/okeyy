// Bot analizi: tüm botlu tek elleri oynatıp istatistik çıkarır (kim ne zaman açtı, kim bitirdi, cezalar, el sonu puanları).
// node test/bot_analiz.js N   ·   env DENEY=0,2 → o koltuklarda cfg._deney açık (deney botu), diğerleri mevcut bot
globalThis.BOT_ENV = process.env;
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
GM.H.wait = () => Promise.resolve();
const N = +process.argv[2] || 300;
const PENS = ['rekor', 'okeyCal', 'herTas', 'yanAc', 'gosterge'];
const deneyK = (process.env.DENEY || '').split(',').filter(Boolean).map(Number);
const S = [0, 1].map(() => ({ el: 0, acti: 0, seri: 0, cift: 0, acTur: 0, bitirdi: 0, okeyBit: 0, puan: 0, yanCeza: 0, digerCeza: 0, eldekiPuan: 0, acamadi: 0, yazdirdi: 0, kafa: 0 }));
let beraber = 0, tur = 0, sayilan = 0, sureMs = 0;
(async () => {
  for (let k = +(process.env.BAS || 0); k < +(process.env.BAS || 0) + N; k++) {
    const rot = k % 2;
    const deney = [0, 1, 2, 3].map(i => deneyK.length ? deneyK.includes((i + rot) % 4) : false);
    const ileriYok = process.env.ILERIYOK ? deney.map(x => !x) : null;
    const cfg = { mode: k % 4 < 2 ? 'katlamali' : 'klasik', team: false, hands: 1, hard: false,
      pen: Object.fromEntries(PENS.map((p, j) => [p, j === 2 || j === 3 ? true : ((k >> j) & 1) === 0])), _deney: deney, _ileriYok: ileriYok };
    E.setRng(E.mulberry(104729 * k + 11));
    const acis = [null, null, null, null];
    let G;
    GM.H.banner = (t) => { const m = /^(.*) EL AÇTI$/.exec(t || ''); if (m) { const i = G.players.findIndex(p => p.name === m[1]); if (i >= 0 && acis[i] === null) acis[i] = G.turnNo; } };
    const t0 = Date.now();
    G = GM.newGame(cfg, { allBots: true });
    let spins = 0;
    while (G.phase !== 'over' && spins++ < 30000) await new Promise(r => setImmediate(r));
    sureMs += Date.now() - t0;
    if (G.phase !== 'over' || !G.hands.length) continue;
    const rec = G.hands[G.hands.length - 1];
    if (rec.void) continue;
    sayilan++; tur += G.turnNo;
    if (rec.draw) beraber++;
    for (let i = 0; i < 4; i++) {
      const s = S[deney[i] ? 1 : 0], P = G.players[i], r = rec.per[i];
      s.el++;
      if (P.opened) { s.acti++; s[P.openKind === 'cift' ? 'cift' : 'seri']++; s.acTur += acis[i] || G.turnNo; } else s.acamadi++;
      if (rec.winner === i) { s.bitirdi++; if (rec.kind.includes('okey')) s.okeyBit++; if (rec.kind.includes('elden')) s.kafa++; }
      s.yazdirdi += (G.cezaYaz || [0, 0, 0, 0])[i];
      s.puan += r.total;
      for (const e of P.penLog || []) { if (e.k === 'side') s.yanCeza += e.amt; else if (e.amt > 0) s.digerCeza += e.amt; }
    }
  }
  const f = (s) => ({
    'el açma %': (100 * s.acti / s.el).toFixed(1), 'seri/çift': s.seri + '/' + s.cift, 'ort. açış turu': (s.acTur / Math.max(1, s.acti)).toFixed(1),
    'bitirme %': (100 * s.bitirdi / s.el).toFixed(1), 'okeyle bitirme': s.okeyBit, 'kafa': s.kafa, 'yazdırdığı ceza (ort)': (s.yazdirdi / s.el).toFixed(1), 'ort. el puanı': (s.puan / s.el).toFixed(1),
    'yan/her taş cezası (ort)': (s.yanCeza / s.el).toFixed(1), 'diğer ceza (ort)': (s.digerCeza / s.el).toFixed(1)
  });
  console.log(JSON.stringify({ el: sayilan, 'taş bitti %': (100 * beraber / sayilan).toFixed(1), 'ort. tur': (tur / sayilan).toFixed(1), 'ms/el': (sureMs / N).toFixed(0), MEVCUT: f(S[0]), ...(deneyK.length ? { DENEY: f(S[1]) } : {}) }, null, 1));
})();
