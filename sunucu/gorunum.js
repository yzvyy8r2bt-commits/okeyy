// Sunucudaki tam oyun durumundan (G) bir oyuncunun görmesi gereken kısmı çıkarır.
// Görünüm, oyuncu 0 numaralı koltukta oturuyormuş gibi döndürülür: telefondaki masa ekranı hiç değişmeden çalışır.
// Başkalarının taşları, deste ve anlık görüntüler gizlenir; sadece sayıları gider.
function viewFor(G, seat) {
  const rot = x => (typeof x === 'number' && x >= 0 && x < 4) ? (x - seat + 4) % 4 : x;
  const turnArr = a => Array.isArray(a) && a.length === 4 ? [0, 1, 2, 3].map(k => a[(k + seat) % 4]) : a;
  const ph = (n, base) => Array.from({ length: n }, (_, k) => ({ id: -(base + k + 1), c: 0, n: 0, fake: false, wild: false, hidden: true }));
  const V = JSON.parse(JSON.stringify(G));
  delete V._ev; delete V._evno; delete V._v;
  V.net = true; V.seat = seat;
  V.cfg.names = turnArr(V.cfg.names); V.cfg.humans = turnArr(V.cfg.humans);
  V.turn = rot(V.turn); V.starter = rot(V.starter); V.startOff = 0;
  V.totals = turnArr(V.totals);
  V.hands = (V.hands || []).map(h => Object.assign(h, { winner: h.winner === null ? null : rot(h.winner), per: turnArr(h.per), penalties: turnArr(h.penalties), opened: turnArr(h.opened) }));
  if (V.rec) for (const k of ['seri', 'cift']) if (V.rec[k]) V.rec[k] = { by: rot(V.rec[k].by), val: V.rec[k].val };
  V.deck = ph(G.deck.length, 1000);
  V.table = V.table.map(m => Object.assign(m, { owner: rot(m.owner), lim: m.lim ? Object.assign(m.lim, { by: rot(m.lim.by) }) : m.lim }));
  V.players = turnArr(V.players).map((P, k) => {
    P.i = k;
    P.sideRef = null; delete P._sira;   // botun sıradaki hamleleri gizli
    P.openSnap = !!P.openSnap; P.turnSnap = !!P.turnSnap;
    if (P.pend) P.pend = { kind: P.pend.kind, val: P.pend.val };
    if (k === 0) { P.human = true; P.bot = false; P.hand = []; }
    else {
      const n = (P.slots || P.hand || []).filter(Boolean).length;
      P.sunucuBot = !!P.bot;   // telefondaki saat: sadece sunucu botu için kısa süre yerine normal tur saati gösterilir
      P.human = false; P.bot = false; P.slots = null; P.hand = ph(n, 100 * k);
    }
    return P;
  });
  const mine = new Set(V.players[0].slots.filter(Boolean).map(t => t.id));
  if (!mine.has(V.freshId)) V.freshId = null;
  return V;
}
// Olayları (duyuru, ses, efekt) görünüme göre çevir: koltuk numaraları döner, "sen / isim" metni seçilir
function eventFor(e, seat) {
  const rot = x => (typeof x === 'number' && x >= 0 && x < 4) ? (x - seat + 4) % 4 : x;
  const txt = v => (v && typeof v === 'object' && 'a' in v) ? (v.s === seat ? v.a : v.b) : v;
  const o = Object.assign({}, e);
  if (o.args) o.args = o.args.map(a => {
    if (a && typeof a === 'object' && 'a' in a && 's' in a) return txt(a);
    if (a && typeof a === 'object' && !Array.isArray(a) && 'i' in a) return Object.assign({}, a, { i: rot(a.i) });
    return a;
  });
  return o;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { viewFor, eventFor };
