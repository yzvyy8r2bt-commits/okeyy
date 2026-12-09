// Kahve kuralı testi: yandan alınan taş, aynı tur yerdeki perden alınan okeyle birlikte çift/per yapılamaz.
// Olay (arkadaş masası): Hakan çift açmış, eşi Osman seri açmış (kırmızı 4-5-okey-7). Sen Hakan'a siyah 13 attın.
// Hakan siyah 13'ü yandan aldı, kırmızı 6'yı koyup eşinin okeyini aldı, siyah 13 + okey çift indirdi → sana 260 ceza (YANLIŞ).
const GM = require('../mobil/src/game');
for (const k of ['render', 'log', 'toast', 'banner', 'sfx', 'handEnd', 'gameEnd', 'handStart', 'discarded', 'ev', 'turn']) GM.H[k] = () => {};
const E = require('../mobil/src/engine');
const K = 0, S = 1, M = 2, Y = 3;
let _id = 7000;
const T = (c, n, x) => Object.assign({ id: _id++, c, n, fake: false, wild: false }, x || {});
let hata = 0;
const ok = (k, m) => { console.log((k ? '  ✓ ' : '  ✗ HATA ') + m); if (!k) hata++; };

function kur(okeyElde) {
  const okey = T(Y, 10, { wild: true }), k6 = T(K, 6), s13 = T(S, 13);
  const cfg = { mode: 'klasik', hands: 1, team: true, speed: 'normal', hard: false, names: ['Hakan', 'Ali', 'Osman', 'Sen'],
    pen: { gosterge: false, rekor: false, okeyCal: true, yanAc: true, herTas: true },
    kur: G => {
      G.gosterge = T(Y, 9); G.okey = { c: Y, n: 10 };
      G.table = []; G.meldSeq = 1;
      const dolgu = []; for (let k = 0; k < 24; k++) dolgu.push(T(k % 4, 1 + (k * 5) % 13));
      G.deck = dolgu;
      G.players.forEach(P => { P.hand = []; P.discards = []; P.penLog = []; P.penalty = 0; P.opened = false; P.acted = false; });
      // Osman (2): seri açmış, kırmızı 4-5-okey(6)-7 ve siyah 11-12-13
      const per = (o, ts, kind) => { const a = kind === 'pair' ? null : E.analyzeMeld(ts); G.table.push(kind === 'pair' ? { id: G.meldSeq++, owner: o, kind: 'pair', type: 'pair', items: ts.map(t => ({ t, c: t.c, n: t.n, by: o })) } : { id: G.meldSeq++, owner: o, kind: 'series', type: a.type, items: a.items.map(x => Object.assign({ by: o }, x)) }); };
      per(2, okeyElde ? [T(K, 4), T(K, 5), T(K, 6), T(K, 7)] : [T(K, 4), T(K, 5), okey, T(K, 7)]);
      per(2, [T(S, 11), T(S, 12), T(S, 13)]);
      G.players[2].opened = true; G.players[2].openKind = 'seri'; G.players[2].openVal = 60;
      // Hakan (0): çift açmış
      per(0, [T(M, 2), T(M, 2)], 'pair'); per(0, [T(Y, 3), T(Y, 3)], 'pair'); per(0, [T(K, 9), T(K, 9)], 'pair'); per(0, [T(M, 11), T(M, 11)], 'pair'); per(0, [T(S, 5), T(S, 5)], 'pair');
      const P = G.players[0]; P.opened = true; P.openKind = 'cift'; P.openVal = 5;
      const el = [k6, T(M, 1), T(Y, 7), T(S, 8)]; if (okeyElde) el.push(okey);
      P.slots = new Array(30).fill(null); el.forEach((t, k) => { P.slots[k] = t; });
      // Sen (3): siyah 13 attın
      G.players[3].discards = [s13];
      G.players[1].hand = [T(K, 1), T(K, 2)]; G.players[3].hand = [T(M, 6), T(M, 7)];
      G.starter = 0; G.turn = 0; G.turnNo = 9; G.phase = 'draw'; P.acted = false;
    } };
  GM.newGame(cfg, {});
  GM.setMe(0);
  return { G: GM.getG(), okey, k6, s13 };
}

console.log('1) Aynı tur yerden alınan okey + yandan taş → hamle yasak, ceza yok');
{
  const { G, okey, k6, s13 } = kur(false);
  let r = GM.hDraw('side'); ok(r && r.ok !== false, 'siyah 13 yandan alındı ' + (r && r.msg || ''));
  const m = G.table.find(x => x.items.some(it => it.t === okey));
  r = GM.hSwap(k6.id, m.id, m.items.findIndex(it => it.t === okey)); ok(r && r.ok !== false, 'kırmızı 6 koyup eşinin okeyini aldı ' + (r && r.msg || ''));
  r = GM.hProcessPairs([s13.id, okey.id]);
  ok(r && r.ok === false && /yandan aldığın taşla/.test(r.msg), 'çift indirme reddedildi: ' + (r && r.msg));
  ok(G.players[3].penalty === 0, 'Sen\'e ceza yok (' + G.players[3].penalty + ')');
  ok(G.players[0].slots.includes(s13) && G.players[0].slots.includes(okey), 'taşlar Hakan\'ın elinde kaldı');
  // Tümünü işle de bu ikisini birlikte kullanamamalı
  r = GM.hProcessAll();
  ok(G.players[3].penalty === 0, 'Tümünü İşle sonrası da Sen\'e ceza yok');
}
console.log('2) Okey önceden elde (önceki turda alınmış) → hamle serbest, ceza yazılır');
{
  const { G, okey, s13 } = kur(true);
  G.players[0].yerden = { turn: G.turnNo - 1, ids: [okey.id] };   // geçen tur yerden alınmıştı
  let r = GM.hDraw('side'); ok(r && r.ok !== false, 'siyah 13 yandan alındı ' + (r && r.msg || ''));
  r = GM.hProcessPairs([s13.id, okey.id]);
  ok(r && r.ok !== false, 'çift indirildi: ' + (r && r.msg));
  ok(G.players[3].penalty === 260, 'Sen\'e 13×20 = 260 ceza (' + G.players[3].penalty + ')');
}
console.log(hata ? hata + ' HATA' : 'KURAL TESTİ SORUNSUZ');
process.exit(hata ? 1 : 0);
