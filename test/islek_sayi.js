// Açtığı turda kendi perine işlenen taş açılış sayısını ve limiti yükseltir (31 Aralık: 177 açıp 13 işledi, 190 olmadı)
const GM = require('../mobil/src/game'), E = require('../mobil/src/engine');
for (const k of ['render', 'log', 'toast', 'banner', 'sfx', 'handEnd', 'gameEnd', 'handStart', 'discarded', 'ev', 'turn']) GM.H[k] = () => {};
const K = 0, S = 1, M = 2, Y = 3; let id = 7000, hata = 0;
const T = (c, n, x) => ({ id: id++, c, n, fake: false, wild: false, ...x }), ok = (b, ad, ek) => { console.log((b ? '  ✓ ' : '  HATA ') + ad, b ? '' : JSON.stringify(ek)); if (!b) hata++; };
const seri = (c, a, b) => Array.from({ length: b - a + 1 }, (_, k) => T(c, a + k)), okey = () => T(Y, 7, { wild: true });
// masa: [sahip, taşlar]; el: ıstaka (null boşluk)
function kur({ el, masa = [], mode = 'katlamali', team = false, rekor = false }) {
  GM.newGame({ mode, hands: 4, team, speed: 'normal', hard: true, names: ['Sen', 'B', 'C', 'D'], humans: [true, true, true, true], pen: { gosterge: false, rekor, okeyCal: true, yanAc: true, herTas: true, yanlisAcma: true, islek: true, okeyAt: true } }, {}); GM.setMe(0);
  const G = GM.getG(); G.starter = 0; G.turn = 0; G.turnNo = 9; G.phase = 'discard'; G.gosterge = T(Y, 6); G.okey = { c: Y, n: 7 }; G.table = []; G.meldSeq = 1; G.deck = seri(K, 1, 13); G.maxSeries = 0; G.maxPairs = 0;
  G.players.forEach((p, k) => { p.human = true; p.bot = false; p.slots = new Array(30).fill(null); p.hand = []; p.discards = []; p.penLog = []; p.penalty = 0; p.opened = false; p.openKind = null; p.openVal = 0; p.acted = true; p.sideTile = null; p.sideUsed = false; if (k) p.slots[0] = T(S, 1); });
  el.forEach((t, k) => { G.players[0].slots[k] = t; });
  for (const [o, ts] of masa) { const a = E.analyzeMeld(ts), P = G.players[o]; G.table.push({ id: G.meldSeq++, owner: o, kind: 'series', type: a.type, items: a.items.map(x => ({ ...x, by: o })) }); P.opened = true; P.openKind = 'seri'; P.openVal = 101; }
  return G;
}
const P = () => GM.getG().players[0], benim = f => GM.getG().table.find(m => m.owner === 0 && f(m)), sec = (c, n) => P().slots.find(t => t && !t.wild && t.c === c && t.n === n), kut = n => benim(m => m.type !== 'run' && m.items[0].n === n);
const E177 = () => [...seri(S, 11, 13), null, ...seri(M, 10, 12), null, ...seri(Y, 10, 12), null, T(K, 13), T(S, 13), T(M, 13), null, ...seri(S, 3, 5), null, T(K, 8), T(M, 8), T(Y, 8)];   // 36+33+33+39+12+24 = 177
{ console.log('ekrandaki el');
  kur({ el: [...E177(), null, T(Y, 13), T(K, 9), T(K, 13)], rekor: true }); let r = GM.hOpen('seri', true); ok(r.ok && P().openVal === 177, '177 ile açtı', [r, P().openVal]);
  r = GM.hProcess([sec(Y, 13).id], kut(13).id); ok(r.ok && P().openVal === 190, 'sarı 13 işlendi → 190', [r, P().openVal]); ok(GM.seriesNeed(1) === 191, 'rakibin limiti 191', GM.seriesNeed(1));
  const G = GM.getG(); ok(P().penLog.filter(e => e.k === 'record').length === 1 && (!G.rec.seri || G.rec.seri.val === 190), 'rekor ödülü tek, 190 üzerinden', P().penLog);
  r = GM.hRegather(); ok(r.ok && !P().opened && P().openVal === 0 && GM.seriesNeed(1) === 101 && !P().penLog.length, 'Geri Topla sayıyı, limiti ve rekoru da geri alır', [r, P().openVal, GM.seriesNeed(1), P().penLog]); }
{ console.log('seri uçları ve düğme');
  kur({ el: [...E177(), null, T(S, 6), T(S, 2), T(K, 1), T(K, 9)] }); GM.hOpen('seri', true); let r = GM.hProcess([sec(S, 6).id], benim(m => m.type === 'run' && m.items[0].p === 3).id); ok(P().openVal === 183, 'sağ uca 6 → +6', P().openVal);
  GM.hProcess([sec(S, 2).id]); ok(P().openVal === 185, 'sol uca 2 → +2', P().openVal);
  kur({ el: [...E177(), null, T(S, 6), T(Y, 13), T(K, 1), T(K, 9)] }); GM.hOpen('seri', true); r = GM.hProcessAll(); ok(r.ok && P().openVal === 196, 'Taşları İşle: 6 ve 13 → 196', [r, P().openVal]);
  kur({ el: [...E177(), null, okey(), T(K, 1), T(K, 9)] }); GM.hOpen('seri', true); const w = P().slots.find(t => t && t.wild), m = benim(q => q.type === 'run' && q.items[0].p === 3); r = GM.hProcess([w.id], m.id, 'hi'); ok(r.ok && P().openVal === 183, 'kendi okeyini 6 yerine işler → +6', [r, P().openVal]);
  kur({ el: [...E177(), null, okey(), T(K, 1), T(K, 9)] }); GM.hOpen('seri', true); r = GM.hProcess([P().slots.find(t => t && t.wild).id], kut(13).id); ok(r.ok && P().openVal === 190, 'kendi okeyini 13 yerine işler → +13', [r, P().openVal]); }
{ console.log('eklenmeyecekler');
  kur({ el: [...E177(), null, T(K, 4), T(K, 1), T(K, 9)], masa: [[1, seri(K, 1, 3)]] }); GM.hOpen('seri', true); let r = GM.hProcess([sec(K, 4).id]); ok(r.ok && P().openVal === 177, 'başkasının perine işlek eklenmez', [r, P().openVal]);
  // rakibin okeyi alınır, sonra per / işlek
  const cal = () => { kur({ el: [...E177(), null, T(K, 5), T(K, 6), T(K, 1), T(Y, 13), T(K, 9)], masa: [[1, [T(K, 4), okey(), T(K, 6), T(K, 7)]]] }); GM.hOpen('seri', true); const m = GM.getG().table.find(q => q.owner === 1); return GM.hSwap(sec(K, 5).id, m.id, m.items.findIndex(x => x.t.wild)); };
  r = cal(); ok(r.ok && P().openVal === 177, 'okey çaldı', r); r = GM.hProcess([P().slots.find(t => t && t.wild).id], kut(13).id); ok(r.ok && P().openVal === 177, 'çaldığı okeyi kendi perine işler → eklenmez', [r, P().openVal]);
  r = cal(); r = GM.hProcess([sec(Y, 13).id], kut(13).id); ok(r.ok && P().openVal === 177, 'okey çaldıktan sonra kendi taşı da eklenmez (perlerdeki kuralla aynı)', [r, P().openVal]);
  r = cal(); { const p = P(), w = p.slots.find(t => t && t.wild), a = sec(K, 9), b = T(K, 10); p.slots = p.slots.map(t => (t === w || t === a ? null : t)); [a, b, w].forEach((t, k) => { p.slots[1 + k] = t; }); } r = GM.hLay(); ok(r.ok && P().openVal === 177, 'çaldığı okeyle per → eklenmez', [r, P().openVal]);
  // sonraki tur
  kur({ el: [...E177(), null, T(Y, 13), T(K, 1), T(K, 9)] }); GM.hOpen('seri', true); { const G = GM.getG(); P().openedThisTurn = false; G.turnNo += 4; } r = GM.hProcess([sec(Y, 13).id], kut(13).id); ok(r.ok && P().openVal === 177, 'sonraki turda işlek eklenmez', [r, P().openVal]);
  // çift açan
  const cf = [1, 3, 5, 9, 11].flatMap(n => [T(M, n), T(M, n)]); kur({ el: [...cf, null, T(K, 4), T(S, 2), T(S, 9)], masa: [[1, seri(K, 1, 3)]] }); r = GM.hOpen('cift', true); GM.hProcess([sec(K, 4).id]); ok(r.ok && P().openVal === 5, 'çift açanın sayısı işlekle artmaz', [r, P().openVal]); }
{ console.log('per (eski kural)'); kur({ el: [...E177(), null, T(K, 1), T(K, 9)] }); GM.hOpen('seri', true); [T(M, 1), T(M, 2), T(M, 3)].forEach((t, k) => { P().slots[1 + k] = t; }); const r = GM.hLay(); ok(r.ok && P().openVal === 183, 'sonradan indirilen per yine eklenir → 183', [r, P().openVal]); }
{ console.log('eşli'); kur({ el: [...E177(), null, T(Y, 13), T(K, 1), T(K, 9)], team: true }); GM.hOpen('seri', true); GM.hProcess([sec(Y, 13).id], kut(13).id); ok(GM.seriesNeed(1) === 191 && GM.seriesNeed(2) === 101, 'limit rakibe 191, eşe katlama yok', [GM.seriesNeed(1), GM.seriesNeed(2)]); }
{ console.log('katlamasız'); kur({ el: [...E177(), null, T(Y, 13), T(K, 1), T(K, 9)], mode: 'klasik' }); GM.hOpen('seri', true); GM.hProcess([sec(Y, 13).id], kut(13).id); ok(P().openVal === 190 && GM.seriesNeed(1) === 101, 'sayı 190, limit 101 kalır', [P().openVal, GM.seriesNeed(1)]); }
console.log(hata ? 'HATA ' + hata : 'İŞLEK SAYI TESTİ SORUNSUZ'); process.exit(hata ? 1 : 0);
