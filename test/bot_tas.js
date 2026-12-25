// Botun taş seçimi (25 Aralık 2026): İsmail'in anlattığı anlar.
//  1) Yerde 1 taş kaldı, bot açamıyor: 8-9 değil küçük taş atar.
//  2) Sağdaki çift açmış, okeyler ortada yok: eşi çıkmış büyük taşı bile atmaz (okeyle çift yaparsa ceza büyük). İki okey de görünüyorsa o taş serbest.
//  3) Masadaki serinin bir taş ötesi ("köprü") tehlikeli sayılır.
//  4) Hile yok: rakiplerin eli ve deste karıştırılınca bot aynı taşı atar.
const fs = require('fs'), path = require('path'), Module = require('module'), yol = path.join(__dirname, '../mobil/src/game.js'), md = new Module(yol, module); md.filename = yol; md.paths = module.paths; md._compile(fs.readFileSync(yol, 'utf8') + '\n;module.exports.botPickDiscard = botPickDiscard; module.exports.isWrongDiscard = isWrongDiscard; module.exports._t = { tehOzet, teh2, olmaz };', yol);   // iç işlev yalnız burada görünür
const E = require('../mobil/src/engine'), GM = md.exports; GM.H.wait = () => new Promise(() => {});
let hata = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  HATA ') + m + (c || x === undefined ? '' : ' → ' + JSON.stringify(x))); if (!c) hata++; };
const K = 0, S = 1, M = 2, Y = 3, AD = ['kırmızı', 'siyah', 'mavi', 'sarı']; const yaz = t => (t.wild ? 'okey' : AD[t.c] + ' ' + t.n);
// bütün 106 taşı dağıtır: istenen taşlar yerine, kalanı karışık olarak rakiplere ve desteye
function kur({ tohum, el, acik = null, masa = [], cift = [], cop = [], sag = null, sagEl = 21, deste, okeyMasada = 0, mode = 'katlamali' }) {
  E.setRng(E.mulberry(tohum)); GM.newGame({ mode, team: false, hands: 1, hard: true, pen: { rekor: true, okeyCal: true, gosterge: true, herTas: true, yanAc: true }, names: ['Bot', 'Sağ', 'Karşı', 'Sol'], humans: [false, false, false, false] }, { allBots: true });
  const G = GM.getG(), hav = []; let id = 1; for (let q = 0; q < 2; q++) for (let c = 0; c < 4; c++) for (let n = 1; n <= 13; n++) hav.push({ id: id++, c, n, fake: false, wild: c === K && n === 2 }); for (let q = 0; q < 2; q++) hav.push({ id: id++, c: K, n: 2, fake: true, wild: false });
  const r = E.mulberry(tohum + 7), al = (c, n) => { const k = hav.findIndex(t => t.c === c && t.n === n && !t.wild && !t.fake); if (k < 0) throw new Error('taş kalmadı ' + AD[c] + ' ' + n); return hav.splice(k, 1)[0]; }, okey = () => hav.splice(hav.findIndex(t => t.wild), 1)[0];
  G.gosterge = al(K, 1); G.okey = { c: K, n: 2 }; G.table = []; G.meldSeq = 1; const ELIM = el.map(([c, n]) => al(c, n)); const P = G.players[0];
  for (const m of masa) { const ts = m.map(x => (x === 'okey' ? okey() : al(...x))), a = E.analyzeMeld(ts); G.table.push({ id: G.meldSeq++, owner: 2, kind: 'series', type: a.type, items: a.items.map(x => ({ ...x, by: 2 })) }); }
  for (const m of cift) { const ts = m.map(x => (x === 'okey' ? okey() : al(...x))); G.table.push({ id: G.meldSeq++, owner: 1, kind: 'pair', type: 'pair', items: ts.map(t => ({ t, c: t.wild ? ts.find(z => !z.wild).c : t.c, n: t.wild ? ts.find(z => !z.wild).n : t.n, by: 1 })) }); }
  const COP = cop.map(([c, n]) => al(c, n)); for (let i = hav.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [hav[i], hav[j]] = [hav[j], hav[i]]; }
  G.players.forEach((p, i) => { p.human = false; p.bot = true; p.slots = null; p.discards = []; p.penLog = []; p.penalty = 0; p.opened = false; p.openKind = null; p.openVal = 0; p.acted = true; p.sideTile = null; p.sideUsed = false; p.calOkey = 0; p.almadi = []; p.hand = i ? [] : ELIM; });
  G.players[2].discards = COP; const s = G.players[1]; if (sag) { s.opened = true; s.openKind = sag; s.openVal = sag === 'cift' ? 6 : 112; } G.players[2].opened = masa.length > 0; if (masa.length) { G.players[2].openKind = 'seri'; G.players[2].openVal = 115; }
  if (acik) { P.opened = true; P.openKind = acik; P.openVal = acik === 'cift' ? 5 : 110; }
  s.hand = hav.splice(0, sagEl); G.players[2].hand = hav.splice(0, masa.length ? 9 : 21); G.players[3].hand = hav.splice(0, 21); G.deck = hav.splice(0, deste); let k = 0; for (const t of hav) G.players[(k++ % 3) + 1].discards.unshift(t);
  G.maxSeries = masa.length ? 115 : 0; G.maxPairs = sag === 'cift' ? 6 : 0; G.maxSeriesBy = 2; G.maxPairsBy = 1; G.turn = 0; G.turnNo = Math.max(9, 84 - deste); G.phase = 'discard'; return G; }
const sec = G => GM.botPickDiscard(G.players[0]);
const dene = (ad, o, say, bek) => { let iyi = 0; const sec_ = {}; for (let z = 0; z < say; z++) { const G = kur({ ...o, tohum: 100 + z }), t = sec(G); sec_[yaz(t)] = (sec_[yaz(t)] || 0) + 1; if (bek(t, G)) iyi++; } ok(iyi === say, ad + ' (' + iyi + '/' + say + ') ' + JSON.stringify(sec_)); return sec_; };

// küçük taş, ya da bütün küçüklerden daha güvenli bir taş (eşleri görünmüş 'ölü' taş)
const kucuk = (t, G) => { if (t.n <= 5) return true; const P = G.players[0], sg = G.players[1], o = GM._t.tehOzet(P, sg), h = x => GM._t.teh2(o, P, sg, x); return t.n < 8 && P.hand.filter(x => !x.wild && x.n <= 5 && !GM.isWrongDiscard(x, G.table)).every(x => h(t) <= h(x) + 0.5); };
console.log('1) Destede 1 taş, bot açamıyor');
const kotu = [[S, 9], [M, 8], [Y, 11], [K, 13], [S, 2], [M, 4], [Y, 6], [K, 7], [S, 12], [M, 11], [Y, 3], [K, 9], [S, 5], [Y, 13]];
dene('sağdaki kapalı: küçük taş gider', { el: kotu, deste: 1 }, 12, kucuk);
dene('sağdaki seri açmış: küçük taş gider', { el: kotu, deste: 1, sag: 'seri', sagEl: 7, masa: [[[S, 6], [S, 7], [S, 8]], [[K, 10], [M, 10], [Y, 10]]] }, 12, kucuk);

console.log('2) Sağdaki çift açmış, okey nerede?');
const cf = [[[K, 5], [K, 5]], [[M, 9], [M, 9]], [[Y, 7], [Y, 7]], [[S, 3], [S, 3]], [[M, 12], [M, 12]], [[Y, 1], [Y, 1]]];
const elim = [[S, 13], [Y, 12], [M, 11], [S, 1], [K, 3], [Y, 4], [M, 6], [S, 8], [K, 11], [Y, 9], [M, 2]];
const cop = [[S, 13], [Y, 12], [M, 11], [S, 1]];   // eşi çıkmışlar: siyah 13, sarı 12, mavi 11, siyah 1
dene('okeyler ortada yok: eşi çıkmış 11-12-13 atılmaz', { el: elim, deste: 5, sag: 'cift', sagEl: 8, cift: cf, cop }, 12, t => t.n < 11);
dene('el açıkken de: eşi çıkmış 13 yerine küçük', { el: elim, acik: 'seri', deste: 5, sag: 'cift', sagEl: 8, cift: cf, cop }, 12, t => t.n < 11);
dene('iki okey de masada: eşi çıkmış büyük taş serbest', { el: elim, acik: 'seri', deste: 3, sag: 'cift', sagEl: 8, cift: cf.slice(0, 4).concat([[[M, 12], 'okey'], [[Y, 1], 'okey']]), cop: cop.concat([[M, 12], [Y, 1]]) }, 12, t => t.n >= 11);
dene('okeyler masada ama geri alınabilir: sağdaki alıp kullanabilir, büyük atılmaz', { el: elim, acik: 'seri', deste: 3, sag: 'cift', sagEl: 8, cift: cf.slice(0, 4).concat([[[M, 12], 'okey'], [[Y, 1], 'okey']]), cop }, 12, t => t.n < 11 || t.n === 13);

console.log('3) Hile yok');
{ let f = 0, n = 0; for (let z = 0; z < 25; z++) for (const o of [{ el: kotu, deste: 1 }, { el: elim, deste: 5, sag: 'cift', sagEl: 8, cift: cf, cop }, { el: kotu, deste: 9, sag: 'seri', sagEl: 9, masa: [[[S, 6], [S, 7], [S, 8]]] }]) {
    const G = kur({ ...o, tohum: 900 + z }), a = sec(G), h = [...G.players[1].hand, ...G.players[2].hand, ...G.players[3].hand, ...G.deck], L = [G.players[1].hand.length, G.players[2].hand.length, G.players[3].hand.length], r = E.mulberry(z); for (let i = h.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [h[i], h[j]] = [h[j], h[i]]; }
    for (let i = 0; i < 3; i++) G.players[i + 1].hand = h.splice(0, L[i]); G.deck = h; const b = sec(G); n++; if (a.id !== b.id) f++; } ok(f === 0, n + ' anda gizli taşlar karıştırıldı, karar değişmedi', f); }
if (process.env.BAK) { const G = kur({ el: kotu, deste: 1, tohum: 100 + +process.env.BAK }), P = G.players[0], sg = G.players[1], o = GM._t.tehOzet(P, sg); console.log(yaz(sec(G)), P.hand.map(t => yaz(t) + ' ' + GM._t.teh2(o, P, sg, t).toFixed(1)).join(' | ')); }
console.log(hata ? '\nHATA ' + hata : '\nHepsi doğru'); process.exit(hata ? 1 : 0);
