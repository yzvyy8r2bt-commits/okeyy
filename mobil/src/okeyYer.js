// Okey sıralı bir pere (3-4-5) bırakılınca hangi uca gireceği. Kural burada YOK: motorun kendi işlevleri okunur, masa hiç değişmez.
// Kalabalık masada per parmak ucundan küçük, okey yanlış uca gidiyordu. Per büyür, oyuncu ucunu seçer (OkeySec.js). Aynı sayı perinde (13-13-13) sorulmaz, doğrudan girer.
const E = require('./engine');
const GM = require('./game');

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
// sıralı perin iki ucu da boş mu (ancak o zaman "hangi uca" diye sorulur; aynı sayı perinde ya da tek ucu boş seride sorulacak bir şey yok)
const ikiUc = (P, m, t) => !!m && m.type === 'run' && uclar(P, m, t).length === 2;
// oyuncu okeyi buraya bırakmak mı istedi: perin ortasına ya da boş ucunun hemen yanına ne kadar yakınsa puan o kadar yüksek
function niyet(P, m, t, r, x, w) {
  const u = uclar(P, m, t), yer = [r.x + r.w / 2];
  if (u.some(o => o.side === 'lo')) yer.push(r.x - w * 0.42);
  if (u.some(o => o.side !== 'lo')) yer.push(r.x + r.w + w * 0.42);
  return yer.reduce((s, n) => s + Math.exp(-(((x - n) / (w * 0.2)) ** 2) / 2), 0);
}
// sürüklenen okey hangi perde: ortasına en yakın per. İki ucu da boş seri okey boyu kadar yandan da tutar (5'in yanına bırakan da sorulur); ötekiler eskisi gibi ancak üstündeyken.
// Okey 5'in hemen yanına bırakılınca ortası komşu perin ilk taşına gelebiliyor: ortasında değilse ve yanındaki seri daha olasıysa, sormadan komşuya girmek yerine o seri sorulur.
// kutular: [[per no, {x, y, w, h}]] · (x, y): okeyin ortası · w, h: okeyin boyu · pay: perin çevresindeki tolerans
function hedef(P, masa, t, kutular, x, y, w, h, pay) {
  const l = [];
  for (const [id, r] of kutular) {
    const m = r && r.w && masa.find(q => String(q.id) === String(id));
    if (!m || m.kind !== 'series') continue;
    const dx = Math.max(r.x - x, 0, x - r.x - r.w), dy = Math.max(r.y - y, 0, y - r.y - r.h);
    if (dx <= w && dy <= h / 2) l.push({ m, r, dx, dy, iki: ikiUc(P, m, t), d: Math.hypot(dx / 2, dy) + Math.abs(y - r.y - r.h / 2) / 2 });
  }
  l.sort((a, b) => a.d - b.d);
  const en = l[0]; if (!en) return null;
  if (en.iki || (en.dy <= pay && Math.abs(x - en.r.x - en.r.w / 2) <= en.r.w * 0.2)) return en.m.id;
  const yan = l.find(a => a.iki && a.dy <= pay), puan = a => niyet(P, a.m, t, a.r, x, w);
  if (yan && puan(yan) > puan(en)) return yan.m.id;
  return en.dx <= pay && en.dy <= pay ? en.m.id : null;
}
// kartta gösterilecek per ve iki ucu; yardim: yardımlı masada elindeki taşlara göre not düşülür
// ek: o uca konunca arkasından, ancak okey sayesinde girebilen taşların (sırasıyla) · biter: oraya konunca el biter · hepsi: iki uçta da biter (tek tek yazılmaz, üstte bir kez söylenir)
function secim(P, masa, t, id, yardim) {
  const m = masa.find(q => q.id === id);
  if (!ikiUc(P, m, t)) return null;
  const uc = uclar(P, m, t);
  if (yardim) {
    const zaten = serbest(P, masa, t);
    for (const o of uc) { const z = devam(P, m, t, o.side); while (z.length && zaten.includes(z[z.length - 1])) z.pop(); o.ek = z.map(x => x.n); o.biter = biter(P, masa, m, t, o.side); }
    if (uc.every(o => o.biter)) uc.forEach(o => { o.hepsi = true; o.biter = false; o.ek = []; });
  }
  return { id, m, uc };
}
const DA = [6, 9, 10];   // altı da, dokuz da, on da; ötekiler "de"
const notYaz = o => (o.biter ? 'Bitersin!' : o.ek && o.ek.length ? o.ek.join(', ') + (DA.includes(o.ek[o.ek.length - 1]) ? ' da' : ' de') + ' girer' : null);

module.exports = { uclar, ikiUc, devam, biter, hedef, secim, notYaz };
