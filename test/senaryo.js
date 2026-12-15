globalThis.BOT_ENV = { ILERI_SEYREK: 1 };   // ileri bakış her 8 turda bir (test hızı)
// Ceza eğitimi senaryoları gerçek oyun motoruyla baştan sona oynanır
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
const { dersKur, DERS_SAYISI } = require('../mobil/src/senaryo');
GM.H.wait = () => Promise.resolve();
let hata = 0; const ok = (c, m) => { if (!c) { console.log('HATA', m); hata++; } else console.log('  ✓', m); };
const ben = () => GM.getG().players[0];
const pts = () => E.rackAnalysis(ben().slots).points;
const tile = f => ben().slots.find(t => t && f(t));
const slotOf = f => ben().slots.findIndex(t => t && f(t));
const adim = (k, G) => G.cfg.egitim.adimlar[k].bitti(G);
async function bekleBot() { for (let k = 0; k < 20 && !GM.getG().dur && GM.getG().turn !== 0; k++) await new Promise(r => setTimeout(r, 5)); await GM.continueFlow(); }
(async () => {
  for (let k = 0; k < DERS_SAYISI; k++) {
    const { cfg } = dersKur(k); const G = GM.newGame(cfg); console.log('Ders', k + 1, cfg.egitim.ad);
    if (k === 0) {
      ok(pts() === 140, 'başta 140 puan'); GM.hDraw('deck'); ok(adim(0, G), 'taş çekildi');
      const y6 = slotOf(t => t.c === 3 && t.n === 6); GM.hMove(y6, 20); ok(pts() === 155, '6 yanına konunca 155');
      const r = GM.hOpen('seri', true); ok(r.ok !== false && ben().opened, 'seri açıldı');
      ok(ben().penLog.some(e => e.k === 'record' && e.amt === -101), 'rekor ödülü −101');
    }
    if (k === 1 || k === 2) {
      const n = k === 1 ? 7 : 5, c = k === 1 ? 0 : 2;
      const r = GM.hDiscard(tile(t => t.n === n && t.c === c).id); ok(r.ok, n + ' atıldı');
      await bekleBot();
      const e = ben().penLog.find(x => x.k === 'side'); ok(e && e.amt === n * 10, 'ceza +' + (n * 10) + ' (' + (e && e.amt) + ')');
      ok(adim(1, G), 'adım tamam');
    }
    if (k === 3) {
      const r = GM.hOpen('seri', true); ok(r.ok !== false && ben().opened, 'okeyli seri açıldı (' + ben().openVal + ')');
      const d = GM.hDiscard(ben().slots.find(Boolean).id); ok(d.ok && !d.wrong, 'taş atıldı, işlek değil');
      await bekleBot();
      ok(ben().penLog.some(e => e.k === 'okey' && e.amt === 101), 'okey çalındı +101');
    }
    if (k === 4) {
      const r = GM.announceGost(0); ok(r.ok, 'gösterge söylendi'); ok(ben().penLog.some(e => e.k === 'gost' && e.amt === -40), 'gösterge −40'); ok(adim(0, G), 'adım tamam');
      const r2 = GM.hDraw('side'); ok(r2.ok, 'yandan alındı'); const y = slotOf(t => t === ben().sideTile); if (y !== 13) GM.hMove(y, 13);
      ok(E.rackAnalysis(ben().slots).pairs.length >= 5, '5 çift (' + E.rackAnalysis(ben().slots).pairs.length + ')'); ok(adim(1, G), 'adım 2 tamam');
      const r3 = GM.hOpen('cift', true); ok(r3.ok !== false && ben().opened && ben().openKind === 'cift', 'çift açıldı ' + (r3.msg || ''));
      ok(G.players[3].penLog.some(e => e.k === 'side' && e.amt === 240), 'Ali\'ye 12×20 = 240 ceza');
    }
    if (k === 5 && false) { const r = GM.hOpen('seri', true); ok(r.ok !== false && ben().opened, 'yardımlı açtı (' + ben().openVal + ')'); }
    if (k === 6 && false) {
      ok(pts() === 108, 'başta 108'); ok(GM.seriesNeed(0) === 111, 'gereken 111');
      const m11 = slotOf(t => t.c === 2 && t.n === 11); GM.hMove(m11, 13); ok(pts() === 119, '11 eklenince 119 (' + pts() + ')');
      const r = GM.hOpen('seri', true); ok(r.ok !== false && ben().opened, 'katlamalıda açtı');
    }
  }
  console.log(hata ? hata + ' HATA' : 'SENARYOLAR SORUNSUZ'); process.exitCode = hata ? 1 : 0;
})();
