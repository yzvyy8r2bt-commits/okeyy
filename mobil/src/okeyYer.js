// Okey masaya bırakılınca hangi perin hangi ucuna girebileceği. Kural burada YOK: motorun kendi işlevleri okunur, masa hiç değişmez.
// Kalabalık masada perler parmak ucundan küçük; okey (her pere uyduğu için) yanlış uca, hatta yandaki pere gidiyordu. Oyuncu büyüyen perlerden yerini seçer (OkeySec.js).
const E = require('./engine');
const GM = require('./game');

const EN_COK = 4;   // en fazla kaç per sorulur
const kopya = m => Object.assign({}, m, { items: m.items.map(x => Object.assign({}, x)), lim: m.lim ? Object.assign({}, m.lim) : undefined });
// taşı kopya pere koy (motorun processTile'ının masadaki karşılığı; çift açanın uç sınırı da sayılır)
function koy(P, m, t, o) {
  E.applyExtend(m, t, o);
  if (P.openKind !== 'cift' || m.type !== 'run') return;
  const tur = GM.getG().turnNo;
  if (!m.lim || m.lim.turn !== tur || m.lim.by !== P.i) m.lim = { turn: tur, by: P.i, lo: 0, hi: 0 };
  m.lim[o.side]++;
}
// okeyin bu perde girebileceği yerler: [{ side, c, n }] — soldan sağa; n / c: okeyin orada yerine geçeceği taş
function uclar(P, m, t) {
  if (!P || !P.opened || !m || m.kind !== 'series' || !t || !t.wild) return [];
  return (GM.extOpts(P, m, t) || []).map(o => ({ side: o.side, c: o.side === 'set' ? o.c : m.items[0].c, n: o.side === 'set' ? m.items[0].n : o.p }))
    .sort((a, b) => (a.side === 'lo' ? 0 : 1) - (b.side === 'lo' ? 0 : 1));
}
const elde = (P, t) => GM.handOf(P).filter(x => x !== t);
// okey o uca konunca arkasından aynı uca girebilen kendi taşların (elde bitiş taşı kalacak kadar)
function devam(P, m, t, side) {
  const k = kopya(m), o = (GM.extOpts(P, k, t) || []).find(x => x.side === side), el = elde(P, t), out = [];
  if (!o || k.type !== 'run') return out;
  koy(P, k, t, o);
  while (out.length < el.length - 1) {
    let b = null;
    for (const x of el) { if (x.wild || out.includes(x)) continue; const q = (GM.extOpts(P, k, x) || []).find(z => z.side === side); if (q) { b = [x, q]; break; } }
    if (!b) break;
    koy(P, k, b[0], b[1]); out.push(b[0]);
  }
  return out;
}
// okey olmadan da masaya girebilen kendi taşların: bunlar için "de girer" denmez (okeyin yeri onları etkilemiyor)
function serbest(P, masa, t) {
  const M = masa.filter(q => q.kind === 'series').map(kopya), out = [];
  for (let d = true; d;) {
    d = false;
    for (const x of elde(P, t)) { if (x.wild || out.includes(x)) continue; for (const q of M) { const o = GM.extOpts(P, q, x); if (o) { koy(P, q, x, o[0]); out.push(x); d = true; break; } } }
  }
  return out;
}
// eldekiler işlenip (seri açtıysa per olarak da indirilip) tek taşa iniyor mu
function biterMi(P, M, el, onceIndir) {
  const yan = P.sideTile && !P.sideUsed ? P.sideTile : null;
  const isle = () => {
    let d = true;
    while (d && el.length > 1) {
      d = false;
      for (const x of (yan && el.includes(yan) ? [yan].concat(el.filter(z => z !== yan)) : el)) {
        if (x.wild) continue;
        for (const q of M) { const o = GM.extOpts(P, q, x); if (o) { koy(P, q, x, o[0]); el.splice(el.indexOf(x), 1); d = true; break; } }
        if (d) break;
      }
    }
  };
  const indir = () => {   // yandan alınan taş bekliyorsa bu ihtimal sayılmaz (yanlış "bitersin" demektense susar)
    if (P.openKind !== 'seri' || yan || el.length < 4) return;
    for (const q of E.bestSeries(el).melds) { if (el.length - q.items.length < 1) continue; for (const i of q.items) el.splice(el.indexOf(i.t), 1); }
  };
  if (onceIndir) { indir(); isle(); } else { isle(); indir(); isle(); }
  return el.length === 1 && el[0] !== yan;   // son taş yandan alınan taş olamaz
}
function biter(P, masa, m, t, side) {
  return [false, true].some(once => {
    const M = masa.filter(q => q.kind === 'series').map(kopya), k = M.find(q => q.id === m.id), o = k && (GM.extOpts(P, k, t) || []).find(x => x.side === side);
    if (!o) return false;
    koy(P, k, t, o);
    return biterMi(P, M, elde(P, t), once);
  });
}
// okeyin bırakıldığı yere en yakın perler, yakından uzağa. kutular: [[per no, {x, y, w, h}]] · (x, y): okeyin ortası · w, h: okeyin boyu
function adaylar(P, masa, t, kutular, x, y, w, h) {
  const l = [];
  for (const [id, r] of kutular) {
    if (!r || !r.w) continue;
    const m = masa.find(q => String(q.id) === String(id));
    if (!uclar(P, m, t).length) continue;
    const dx = Math.max(r.x - x, 0, x - r.x - r.w), dy = Math.max(r.y - y, 0, y - r.y - r.h);
    if (dx > w || dy > h * 0.5) continue;
    l.push({ id: m.id, dx, dy, d: Math.hypot(dx * 0.5, dy) + 0.5 * Math.abs(y - r.y - r.h / 2) });   // yanına bırakan da sayılır: yatay uzaklık yarı ağırlıkta
  }
  return l.sort((a, b) => a.d - b.d).slice(0, EN_COK);
}
// sormadan konur mu: çevrede tek per, tek yer var ve okey tam onun üstünde
function dogrudan(P, masa, t, l, pay) {
  if (l.length !== 1 || l[0].dx > pay || l[0].dy > pay) return null;
  const u = uclar(P, masa.find(q => q.id === l[0].id), t);
  return u.length === 1 ? { id: l[0].id, side: u[0].side } : null;
}
// ekranda gösterilecek liste; yardim: yardımlı masada elindeki taşlara göre not düşülür
// ek: o uca konunca arkasından, ancak okey sayesinde girebilen taşların (sırasıyla) · biter: oraya konunca el biter · hepsi: nereye konsa biter (tek tek yazılmaz, üstte bir kez söylenir)
function liste(P, masa, t, l, yardim) {
  const out = l.map(a => { const m = masa.find(q => q.id === a.id); return { id: a.id, m, uc: uclar(P, m, t) }; }).filter(a => a.uc.length);
  if (!yardim || !out.length) return out;
  const zaten = serbest(P, masa, t), yer = out.flatMap(a => a.uc.map(o => { const z = devam(P, a.m, t, o.side); while (z.length && zaten.includes(z[z.length - 1])) z.pop(); o.ek = z.map(x => x.n); o.biter = biter(P, masa, a.m, t, o.side); return o; }));
  if (yer.every(o => o.biter)) yer.forEach(o => { o.hepsi = true; o.biter = false; o.ek = []; });
  return out;
}
const DA = [6, 9, 10];   // altı da, dokuz da, on da; ötekiler "de"
const notYaz = o => (o.biter ? 'Bitersin!' : o.ek && o.ek.length ? o.ek.join(', ') + (DA.includes(o.ek[o.ek.length - 1]) ? ' da' : ' de') + ' girer' : null);

// kartın dizilişi: taşlar en büyük olacak biçimde satırlara böler. W, H: perlere kalan yer (hepsi u biriminde). Döner: { satir: [[...]], w, not: [satırda not var mı] }
const OL = { oran: 6.5 / 4.7, pay: 1.5, ara: 0.3, bos: 0.9, kutuAra: 2, satirAra: 1.4, not: 4.2, enBuyuk: 11.5 };   // kutu payı, taş arası, parlayan yerin pere uzaklığı, kutular ve satırlar arası, not yüksekliği
const kutuSabit = a => 2 * OL.pay + (a.m.items.length + a.uc.length - 1) * OL.ara + a.uc.length * OL.bos, tasSay = a => a.m.items.length + a.uc.length;
const kutuEn = (a, w) => kutuSabit(a) + tasSay(a) * w;   // bir perin kutusu ne kadar geniş
function dizilis(l, W, H) {
  let en = null;
  for (let R = l.length > 2 ? 2 : 1; R <= Math.min(3, l.length); R++) {
    const satir = []; let k = 0;
    for (let i = 0; i < R; i++) { const n = Math.ceil((l.length - k) / (R - i)); satir.push(l.slice(k, k + n)); k += n; }
    const not = satir.map(s => s.some(a => a.uc.some(notYaz)));
    const wy = (H - (R - 1) * OL.satirAra - R * 2 * OL.pay - not.filter(Boolean).length * OL.not) / R / OL.oran;
    const wx = Math.min(...satir.map(s => (W - (s.length - 1) * OL.kutuAra - s.reduce((t, a) => t + kutuSabit(a), 0)) / s.reduce((t, a) => t + tasSay(a), 0)));
    const w = Math.min(OL.enBuyuk, wx, wy);
    if (!en || w > en.w + 0.05) en = { satir, w, not };
  }
  return en;
}

module.exports = { uclar, devam, biter, adaylar, dogrudan, liste, notYaz, dizilis, kutuEn, OL, EN_COK };
