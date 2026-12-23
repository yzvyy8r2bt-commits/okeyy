globalThis.BOT_ENV = { ILERI_SEYREK: 1 };   // ileri bakış her 8 turda bir (test hızı)
// Ceza/ödül eğitimleri gerçek oyun motoruyla baştan sona oynanır.
// Her adımda: 1) istenen hamle dışındaki her hamle geri çevrilmeli (ceza yazılmaz, ders takılmaz), 2) istenen hamleyle adım tamamlanmalı,
// 3) dersin sonunda yazılan ceza/ödül metindekiyle aynı olmalı
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
const { dersKur, DERS_SAYISI } = require('../mobil/src/senaryo');
GM.H.wait = () => Promise.resolve();
let hata = 0; const ok = (c, m) => { if (!c) { console.log('  HATA', m); hata++; } else console.log('  ✓', m); };
const ben = () => GM.getG().players[0];
const tas = (c, n) => ben().slots.find(t => t && t.c === c && t.n === n);
const coz = (x, G) => (typeof x === 'function' ? x(G) : x);
const dur = ms => new Promise(r => setTimeout(r, ms));
// oyuncunun yapabileceği bütün hamleler
const hepsi = () => [['hDraw', 'deck'], ['hDraw', 'side'], ['hOpen', 'seri', true], ['hOpen', 'cift', true], ['hRegather'], ['hReturnSide'], ['hProcessAll'], ['hLay'], ['hProcessPairs', []], ['announceGost', 0], ...ben().slots.filter(Boolean).map(t => ['hDiscard', t.id])];
// taşı adımın gösterdiği göze koy
const koy = (G, a) => { const t = coz(a.tas, G)[0], k = coz(a.goz, G); ok(t && k !== null && k !== undefined, 'parlayan taş ve göz belli'); GM.hInsert(ben().slots.indexOf(t), k, false); };
// [istenen hamleler (sırayla), sondaki ceza/ödül: oyuncu, tür, puan]
const DERS = [
  { yol: [() => ['hDraw', 'deck'], 'koy', () => ['hOpen', 'seri', true]], son: [[0, 'record', -101]] },
  { yol: [() => ['hDiscard', tas(1, 7).id]], son: [[0, 'side', 70]] },
  { yol: [() => ['hDiscard', tas(0, 5).id]], son: [[0, 'side', 50]] },
  { yol: [() => ['hOpen', 'seri', true], () => ['hDiscard', tas(0, 4).id]], son: [[0, 'okey', 101]] },
  { yol: [() => ['announceGost', 0], () => ['hDraw', 'side'], 'koy', () => ['hOpen', 'cift', true]], son: [[0, 'gost', -110], [3, 'side', 240]] },
];
(async () => {
  ok(DERS.length === DERS_SAYISI, DERS_SAYISI + ' ders');
  for (let k = 0; k < DERS_SAYISI; k++) {
    const { cfg } = dersKur(k), G = GM.newGame(cfg), ad = cfg.egitim.adimlar, yol = DERS[k].yol; let i = 0, y = 0;
    console.log('Ders', k + 1, cfg.egitim.ad);
    const taslar = {}; [...ben().slots, ...G.table.flatMap(m => m.items.map(x => x.t)), ...G.players.slice(1).flatMap(p => p.hand || []), ...G.players.flatMap(p => p.discards), G.gosterge].filter(Boolean).forEach(t => { const a = t.c + ':' + t.n; taslar[a] = (taslar[a] || 0) + 1; });
    ok(Object.values(taslar).every(n => n <= 2), 'hiçbir taş ikiden fazla değil');
    for (let tur = 0; tur < 40 && !ad[i].son; tur++) {
      const a = ad[i], h = y < yol.length ? yol[y] : null;
      ok(!!coz(a.metin, G) && coz(a.metin, G).length <= 135, (i + 1) + '. adımın metni kısa (' + coz(a.metin, G).length + ')');
      if (G.turn === 0 && h) {
        const dogru = h === 'koy' ? null : JSON.stringify(h());
        const kacan = hepsi().filter(x => JSON.stringify(x) !== dogru && !a.izin(G, x[0], x.slice(1)));
        // 4. dersin 2. adımında istediği taşı atabilir
        ok(!kacan.filter(x => !(k === 3 && i === 1 && x[0] === 'hDiscard')).length, 'yanlış hamleler geri çevrildi' + (kacan.length ? ' (' + JSON.stringify(kacan[0]) + ')' : ''));
        if (h === 'koy') koy(G, a);
        else { const [ad0, ...arg] = h(); ok(!a.izin(G, ad0, arg), ad0 + ' izinli'); const r = GM[ad0](...arg); ok(!r || r.ok !== false, ad0 + ' yapıldı' + (r && r.ok === false ? ': ' + r.msg : '')); }
        y++;
      }
      await dur(5); if (G.turn !== 0 && !G.dur) await GM.continueFlow(); await dur(20);
      while (!ad[i].son && ad[i].bitti(G)) i++;
    }
    ok(ad[i].son && y === yol.length, 'ders tamamlandı');
    for (const [o, tur, amt] of DERS[k].son) { const e = G.players[o].penLog.find(x => x.k === tur); ok(e && e.amt === amt, G.players[o].name + ' ' + tur + ' ' + amt + ' (' + (e && e.amt) + ')'); ok(coz(ad[i].metin, G).includes(String(Math.abs(amt))), 'metinde ' + Math.abs(amt) + ' yazıyor'); }
    ok(G.players.reduce((s, p) => s + p.penLog.length, 0) === DERS[k].son.length, 'başka ceza yazılmadı');
  }
  // bot beklerken dersten çıkılıp yeni ders açılırsa eski bot yeni masaya karışmaz
  { let birak; GM.H.wait = () => new Promise(r => { birak = r; }); const a = GM.newGame(dersKur(1).cfg); GM.hDiscard(tas(1, 7).id); GM.continueFlow(); await dur(20); const eski = birak; const b = GM.newGame(dersKur(3).cfg); const once = JSON.stringify([b.table.length, b.turn, b.players.map(p => p.penLog.length)]); if (eski) eski(); await dur(30); ok(a !== b && once === JSON.stringify([b.table.length, b.turn, b.players.map(p => p.penLog.length)]) && !b.dur, 'eski dersin botu yeni derse karışmadı'); }
  console.log(hata ? hata + ' HATA' : 'EĞİTİMLER SORUNSUZ'); process.exit(hata ? 1 : 0);
})();
