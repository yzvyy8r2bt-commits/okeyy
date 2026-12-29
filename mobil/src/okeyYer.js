// Okey sıralı bir pere (3-4-5) bırakılınca hangi uca gireceği. Kural burada YOK: motorun kendi işlevleri okunur, masa hiç değişmez.
// Kalabalık masada per parmak ucundan küçük, okey yanlış uca gidiyordu. Per büyür, oyuncu ucunu seçer (OkeySec.js). Aynı sayı perinde (13-13-13) sorulmaz, doğrudan girer.
const GM = require('./game');

// okeyin bu perde girebileceği yerler: [{ side, c, n }] — soldan sağa; n / c: okeyin orada yerine geçeceği taş
function uclar(P, m, t) {
  if (!P || !P.opened || !m || m.kind !== 'series' || !t || !t.wild) return [];
  return (GM.extOpts(P, m, t) || []).map(o => ({ side: o.side, c: o.side === 'set' ? o.c : m.items[0].c, n: o.side === 'set' ? m.items[0].n : o.p }))
    .sort((a, b) => (a.side === 'lo' ? 0 : 1) - (b.side === 'lo' ? 0 : 1));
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
// kartta gösterilecek per ve iki ucu (elindeki taşlara göre ipucu yazılmaz: İsmail istemedi)
function secim(P, masa, t, id) {
  const m = masa.find(q => q.id === id);
  return ikiUc(P, m, t) ? { id, m, uc: uclar(P, m, t) } : null;
}

module.exports = { uclar, ikiUc, hedef, secim };
