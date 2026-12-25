// 25 Aralık 2026 kuralları:
//  1) Elden inen 6 ve üzeri taşlı seri masada bölünür (6 → 3+3, 7 → 4+3, 8 → 4+4, 9 → 5+4, 10 → 5+5; hiçbir parça 6 taş olmaz).
//  2) Yandan alınan taş göstergeyle çift olur (açarken de, açtıktan sonra da) ama taşı atana ceza yazılmaz.
//  3) gostSor: dayının "ceza yazılmaz, yine de açmak ister misiniz?" sorusu yalnız ceza olabilecek masada çıkar.
const E = require('../mobil/src/engine'), GM = require('../mobil/src/game');
GM.H.wait = () => new Promise(() => {});
const soz = []; GM.H.toast = m => { soz.push(typeof m === 'string' ? m : m.a + ' | ' + m.b); };
let hata = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  HATA ') + m + (c || x === undefined ? '' : ' → ' + JSON.stringify(x))); if (!c) hata++; };
const K = 0, S = 1, M = 2, Y = 3;
let id = 500; const T = (c, n, x = {}) => ({ id: id++, c, n, fake: false, wild: false, ...x });
const OK = () => T(Y, 13, { wild: true });
const seri = (c, a, b) => { const o = []; for (let n = a; n <= b; n++) o.push(T(c, n)); return o; };
const kalan = P => GM.handOf(P);
const uclar = G => G.table.filter(m => m.type === 'run').map(m => m.items.map(x => x.n).join('-'));
// durum sunucudaki gibi yazıya çevrilip geri okunsun (her hamle arasında)
const yaz = () => { GM.importState(GM.exportState()); return GM.getG(); };

function kur({ el = [], yan = null, cop = null, masa = [], ciftler = [], acik = null, mode = 'klasik', pen = {}, team = false, sag = null, hands = 1 }) {
  GM.newGame({ mode, team, hands, hard: false, pen: { rekor: false, okeyCal: true, gosterge: true, herTas: true, yanAc: true, ...pen }, names: ['Sen', 'Sağ', 'Karşı', 'Sol'], humans: [true, true, true, true] });
  const G = GM.getG(); GM.setMe(0);
  G.turn = 0; G.turnNo = 9; G.phase = yan ? 'draw' : 'discard'; G.gosterge = T(Y, 12); G.okey = { c: Y, n: 13 }; G.table = []; G.meldSeq = 1;
  G.deck = seri(K, 1, 13).concat(seri(M, 1, 7));
  G.players.forEach((p, k) => { p.human = true; p.bot = false; p.slots = new Array(30).fill(null); p.hand = []; p.discards = []; p.penLog = []; p.penalty = 0; p.opened = false; p.openKind = null; p.openVal = 0; p.acted = true; p.sideTile = null; p.sideUsed = false; if (k) p.slots[0] = T(S, 1); });
  const P = G.players[0]; let k = 0; for (const x of el) { if (x) P.slots[k] = x; k++; }
  if (acik) { P.opened = true; P.openKind = acik; P.openVal = acik === 'cift' ? 5 : 110; }
  if (sag) { G.players[1].opened = true; G.players[1].openKind = sag; G.players[1].openVal = 5; }
  for (const ts of masa) { const a = E.analyzeMeld(ts); G.table.push({ id: G.meldSeq++, owner: 1, kind: 'series', type: a.type, items: a.items.map(x => ({ ...x, by: 1 })) }); }
  for (const ts of ciftler) G.table.push({ id: G.meldSeq++, owner: 1, kind: 'pair', type: 'pair', items: ts.map(t => ({ t, c: t.c, n: t.n })) });
  if (yan) { G.players[3].discards = [T(M, 5), yan]; if (cop) { G.players[3].penLog.push({ eid: 9001, k: 'wrong', label: 'Yanlışa atma', amt: 101, tileId: yan.id }); G.players[3].penalty = 101; } }
  soz.length = 0; return G;
}
const al = () => { const r = GM.hDraw('side'); return r && r.tile; };
// yandan alınan taşı ıstakada verilen taşın hemen sağına koyar
const yanina = (P, t, es) => { const i = P.slots.indexOf(t); P.slots[i] = null; const j = P.slots.findIndex(x => x && x.id === es.id) + 1; if (P.slots[j]) throw new Error('yer dolu'); P.slots[j] = t; };

console.log('1) Uzun seri bölünür');
{
  const bek = { 3: [3], 4: [4], 5: [5], 6: [3, 3], 7: [4, 3], 8: [4, 4], 9: [5, 4], 10: [5, 5], 11: [4, 4, 3], 12: [4, 4, 4], 13: [5, 4, 4] };
  for (let n = 3; n <= 13; n++) { const m = E.analyzeRun(seri(S, 1, n)), b = E.seriBol(m); ok(b.map(x => x.items.length).join() === bek[n].join() && b.reduce((a, x) => a + x.value, 0) === m.value && b.flatMap(x => x.items.map(q => q.n)).join() === m.items.map(q => q.n).join(), n + ' taş → ' + bek[n].join('+'), b.map(x => x.items.length)); }
  ok(E.seriBol(E.analyzeSet([T(K, 9), T(S, 9), T(M, 9), T(Y, 9)])).length === 1, 'aynı sayı peri bölünmez');
}
{
  // İsmail'in örneği: siyah 1-2-3-4-5-6 ile açış
  const el = [...seri(S, 1, 6), null, T(K, 13), T(S, 13), T(M, 13), null, T(K, 12), T(S, 12), T(M, 12), null, T(K, 10), T(S, 10), T(M, 10), null, T(S, 4), T(K, 2)];
  let G = kur({ el }), P = G.players[0], once = P.slots.map(t => t && t.id).join(); let r = GM.hOpen('seri', true); G = yaz(); P = G.players[0];
  ok(r.ok && P.opened && P.openVal === 126 && uclar(G).join(' ') === '1-2-3 4-5-6', 'siyah 1-6 ile açınca masada 1-2-3 ve 4-5-6', { r, u: uclar(G), v: P.openVal });
  ok(/bölündü/.test(r.msg), 'oyuncuya söyleniyor: ' + r.msg); ok(G.table.every(m => m.owner === 0) && new Set(G.table.map(m => m.id)).size === G.table.length, 'her parçanın sahibi ve kimliği var');
  ok(E.isWrongDiscard(T(S, 4), G.table) && E.isWrongDiscard(T(S, 3), G.table) && E.isWrongDiscard(T(S, 7), G.table) && !E.isWrongDiscard(T(S, 5), G.table) && !E.isWrongDiscard(T(S, 2), G.table), 'işlek olanlar: siyah 3, 4 ve 7 (2 ve 5 değil)');
  r = GM.hProcessAll(); G = yaz(); ok(r.ok && uclar(G).join(' ') === '1-2-3-4 4-5-6', 'eldeki ikinci siyah 4 ilk parçaya işleniyor', uclar(G));
  r = GM.hRegather(); G = yaz(); ok(r.ok && !G.players[0].opened && G.table.length === 0 && G.players[0].slots.map(t => t && t.id).join() === once, 'Geri Topla: bütün taşlar eski yerine geliyor', r);
}
{
  // parça parça açılış
  const el = [...seri(S, 1, 7), null, T(K, 13), T(S, 13), T(M, 13), null, T(K, 2), null, T(M, 4)]; let G = kur({ el }), r = GM.hOpen('seri', true); G = yaz();
  ok(r.pending && uclar(G).join(' ') === '1-2-3-4 5-6-7' && G.players[0].pend.val === 67, 'limit tutmadan indirilen 7 taş da 4+3 iner, puanı 67', { r, u: uclar(G) });
  const P = G.players[0]; [T(K, 12), T(S, 12), T(M, 12)].forEach((t, k) => { P.slots[20 + k] = t; }); r = GM.hOpen('seri', true); G = yaz(); ok(r.ok && G.players[0].opened && G.players[0].openVal === 103 && G.table.length === 4, 'tamamlanınca açılış 103 puan', { r, n: G.table.length });
}
{
  // açtıktan sonra indirilen per, ters dizilmiş (13'ten aşağı) ve okeyli
  let G = kur({ el: [...seri(M, 5, 13).reverse(), null, T(K, 2)], acik: 'seri', sag: 'seri' }), r = GM.hLay(); G = yaz(); ok(r.ok && uclar(G).join(' ') === '5-6-7-8-9 10-11-12-13' && /bölündü/.test(r.msg), 'sonradan inen 9 taş 5+4 iner (ters dizili)', { r, u: uclar(G) });
  G = kur({ el: [T(M, 4), T(M, 5), OK(), T(M, 7), T(M, 8), OK(), null, T(K, 2)], acik: 'seri', sag: 'seri' }); r = GM.hLay(); G = yaz(); ok(r.ok && uclar(G).join(' ') === '4-5-6 7-8-9' && G.table[0].items[2].t.wild && G.table[1].items[2].t.wild, 'okeyler yerinde kalır: 4-5-(6) ve 7-8-(9)', uclar(G));
  ok(E.canSwapAt(G.table[0], 2, T(M, 6)) && E.canSwapAt(G.table[1], 2, T(M, 9)) && !E.canSwapAt(G.table[0], 2, T(M, 9)), 'her okeyi kendi taşı alır');
  G = kur({ el: [T(M, 9), null, T(K, 2)], masa: [seri(M, 4, 8)], acik: 'seri', sag: 'seri' }); r = GM.hProcess([G.players[0].slots[0].id]); G = yaz(); ok(r.ok && uclar(G).join(' ') === '4-5-6 7-8-9' && /ikiye bölündü/.test(r.msg) && G.table.length === 2 && G.table.every(m => m.owner === 1), 'işlenerek 6 taşa uzayan seri de ikiye bölünür: 4-5-6 ve 7-8-9', { u: uclar(G), r });
  ok(E.isWrongDiscard(T(M, 6), G.table) && E.isWrongDiscard(T(M, 7), G.table) && E.isWrongDiscard(T(M, 3), G.table) && E.isWrongDiscard(T(M, 10), G.table) && !E.isWrongDiscard(T(M, 5), G.table), 'artık mavi 6 ve 7 de işlek (3 ve 10 zaten işlekti)');
  // aynı sürüklemede iki taş, sağ uca: 9 ve 10 → 4-5-6 ve 7-8-9-10; taşlar tek tek, hep doğru parçaya
  G = kur({ el: [T(M, 9), T(M, 10), T(M, 7), null, T(K, 2)], masa: [seri(M, 4, 8)], acik: 'seri', sag: 'seri' }); { const once = G.players[0].slots.map(t => t && t.id).join(), mid = G.table[0].id, el = G.players[0].slots.filter(t => t && t.c === M).map(t => t.id); r = GM.hProcess(el, mid); G = yaz(); ok(r.ok && r.count === 3 && uclar(G).join(' ') === '4-5-6-7 7-8-9-10', 'üç taş birden bırakılınca: 9 ve 10 sağ parçaya, ikinci 7 sol parçaya', { u: uclar(G), r }); r = GM.hRegather(); G = yaz(); ok(r.ok && uclar(G).join(' ') === '4-5-6-7-8' && G.table.length === 1 && G.players[0].slots.map(t => t && t.id).join() === once, 'Geri Topla: masa ve el eski hâline geliyor', uclar(G)); }
  // Taşları İşle, sol uçtan, okeyli seri; çift açanın iki taş sınırı
  G = kur({ el: [T(M, 3), T(M, 2), null, T(K, 2), T(K, 9)], masa: [[T(M, 4), OK(), T(M, 6), T(M, 7), T(M, 8)]], acik: 'cift', sag: 'seri' }); r = GM.hProcessAll(); G = yaz(); ok(r.ok && uclar(G).join(' ') === '2-3-4-5 6-7-8', 'sol uçtan iki taş: 2-3-4-(5) ve 6-7-8', { u: uclar(G), r }); { const l = G.table[0].lim; ok(l && l.lo === 2 && l.hi === 0, 'çift açanın sınırı: sol uçta 2 dolu, yeni iç uç boş', l); } ok(G.table[0].items[3].t.wild && E.canSwapAt(G.table[0], 3, T(M, 5)), 'okey kendi parçasında, kendi taşıyla alınır');
  G = kur({ el: [T(M, 9), T(M, 10), T(M, 11), T(K, 2), T(K, 9)], masa: [seri(M, 4, 8)], acik: 'cift', sag: 'seri' }); r = GM.hProcessAll(); G = yaz(); ok(r.count === 2 && uclar(G).join(' ') === '4-5-6 7-8-9-10', 'çift açan bir uca en çok 2 taş: 11 elde kaldı', { u: uclar(G), r });
}

{
  // yan yana dizilen uzun seri tek per sayılır: son taş elde kalıp el bitebilsin (6 taşın hepsi elde: 5'i iner, biri atılır)
  let G = kur({ el: seri(S, 4, 9), acik: 'seri', sag: 'seri' }), r = GM.hLay(); G = yaz(); ok(r.ok && GM.handOf(G.players[0]).length === 1 && uclar(G).length === 1, 'elde yalnız 6 taşlı seri: 5 taş iner, biri elde', { r, u: uclar(G) }); GM.hDiscard(GM.handOf(G.players[0])[0].id); ok(GM.getG().phase === 'over', 'son taş atılınca el biter');
  // ayrı ayrı dizilen iki per ayrı iner
  G = kur({ el: [...seri(S, 1, 3), null, ...seri(S, 4, 8), null, T(K, 2)], acik: 'seri', sag: 'seri' }); r = GM.hLay(); G = yaz(); ok(r.ok && uclar(G).join(' ') === '1-2-3 4-5-6-7-8' && !/bölündü/.test(r.msg), 'aralıklı dizilen 1-2-3 ve 4-8 dizildiği gibi iner', { r, u: uclar(G) });
}

console.log('2) Yandan alınan taş + gösterge');
const dort = () => [T(K, 9), T(K, 9), null, T(S, 2), T(S, 2), null, T(M, 6), T(M, 6), null, T(K, 1), T(K, 1), null];
const g12 = () => T(Y, 12, { gost: true });
const ciftDene = (ad, { pen, es, cop, mode, bekCeza, bekSor, kopya }) => {
  const yan = T(S, 13), g = g12(), taslar = es === 'gost' ? [g] : es === 'okey' ? [OK()] : [T(S, 13)];
  let G = kur({ el: [...dort(), taslar[0], null, null, T(M, 11), T(K, 4)], yan, pen, cop, mode }); const t = al(); yanina(G.players[0], t, taslar[0]);
  G = yaz(); const sor = GM.gostSor(); G = yaz(); const r = GM.hOpen('cift', true); G = yaz(); const P = G.players[0], V = G.players[3];
  ok(r.ok && P.opened && P.openVal === 5 && P.sideUsed && V.penalty === bekCeza && sor === bekSor, ad + ': açtı, soldakine ' + bekCeza + (bekSor ? ', dayı sorar' : ', dayı sormaz'), { r, ceza: V.penalty, log: V.penLog.map(e => e.label), sor, used: P.sideUsed });
  if (es === 'gost') ok(soz.some(m => /ceza yazılmadı \| Sen .*ceza yazılmaz/.test(m)) === bekSor, '   duyuru ' + (bekSor ? 'var: ' + (soz.find(m => /ceza yazıl/.test(m)) || '') : 'yok (zaten ceza yok)'), soz);
  const at = P.slots.find(x => x && x.n === 11); const d = GM.hDiscard(at.id); ok(d.ok && GM.getG().turn === 1, '   taşını atıp sırayı geçirebiliyor', d);
};
ciftDene('her taş cezalı, göstergeyle', { es: 'gost', pen: {}, bekCeza: 0, bekSor: true });
ciftDene('yalnız yandan açma cezalı, göstergeyle', { es: 'gost', pen: { herTas: false }, bekCeza: 0, bekSor: true });
ciftDene('cezasız masa, göstergeyle', { es: 'gost', pen: { herTas: false, yanAc: false }, bekCeza: 0, bekSor: false });
ciftDene('katlamalı her taş cezalı, göstergeyle', { es: 'gost', pen: {}, mode: 'katlamali', bekCeza: 0, bekSor: true });
ciftDene('her taş cezalı, kendi eşiyle (değişmedi)', { es: 'es', pen: {}, bekCeza: 260, bekSor: false });
ciftDene('her taş cezalı, okeyle (değişmedi)', { es: 'okey', pen: {}, bekCeza: 260, bekSor: false });
ciftDene('işlek taş, göstergeyle: 101 durur, üstüne yazılmaz', { es: 'gost', pen: {}, cop: true, bekCeza: 101, bekSor: true });
ciftDene('işlek taş, kendi eşiyle (değişmedi): 101 + 260', { es: 'es', pen: {}, cop: true, bekCeza: 361, bekSor: false });
{
  // parça parça çift açış: önce 3 çift (biri yandan + gösterge), sonra kalan
  const g = g12(); let G = kur({ el: [T(K, 9), T(K, 9), null, T(S, 2), T(S, 2), null, g, null, null, T(M, 11), T(K, 4)], yan: T(S, 13) }); let P = G.players[0]; yanina(P, al(), g); G = yaz();
  let r = GM.hOpen('cift', true); G = yaz(); P = G.players[0]; ok(r.pending && P.pend.val === 3 && !P.opened && GM.gostSor() === false, '3 çift bekliyor; çift indi, bir daha sorulmaz', r);
  [T(M, 6), T(M, 6), null, T(K, 1), T(K, 1)].forEach((t, k) => { if (t) P.slots[16 + k] = t; }); G = yaz(); r = GM.hOpen('cift', true); G = yaz(); P = G.players[0]; ok(r.ok && P.opened && P.openVal === 5 && G.players[3].penalty === 0 && P.sideUsed, 'tamamlanınca açıldı, ceza yazılmadı', { r, c: G.players[3].penalty });
}
{
  const dene = (ad, { acik, sag, pen, es, cop, bekCeza, bekSor }) => {
    const x = es === 'gost' ? g12() : T(S, 13); let G = kur({ el: [x, null, null, T(M, 11), T(K, 4)], yan: T(S, 13), acik, sag, pen, cop, masa: acik === 'seri' ? [seri(M, 2, 4)] : [], ciftler: sag === 'cift' ? [[T(K, 5), T(K, 5)]] : [] });
    yanina(G.players[0], al(), x); G = yaz(); const sor = GM.gostSor(), r = GM.hProcessPairs([]); G = yaz(); const P = G.players[0];
    ok(r.ok && G.players[3].penalty === bekCeza && sor === bekSor && P.sideUsed && GM.handOf(P).length === 2, ad + ': indirdi, soldakine ' + bekCeza + (bekSor ? ', dayı sorar' : ', dayı sormaz'), { r, c: G.players[3].penalty, sor });
  };
  dene('çift açmış, her taş cezalı, göstergeyle', { acik: 'cift', sag: 'seri', es: 'gost', bekCeza: 0, bekSor: true });
  dene('çift açmış, her taş cezalı, eşiyle (değişmedi)', { acik: 'cift', sag: 'seri', es: 'es', bekCeza: 260, bekSor: false });
  dene('çift açmış, yalnız yandan açma cezalı, göstergeyle', { acik: 'cift', sag: 'seri', es: 'gost', pen: { herTas: false }, bekCeza: 0, bekSor: false });
  dene('seri açmış (masada çift var), her taş cezalı, göstergeyle', { acik: 'seri', sag: 'cift', es: 'gost', bekCeza: 0, bekSor: true });
  dene('seri açmış (masada çift var), her taş cezalı, eşiyle (değişmedi)', { acik: 'seri', sag: 'cift', es: 'es', bekCeza: 130, bekSor: false });
}
{
  // geri bırak: taş soldakine döner, ceza yok, desteden çekilir
  const g = g12(); let G = kur({ el: [...dort(), g, null, null, T(M, 11), T(K, 4)], yan: T(S, 13) }); yanina(G.players[0], al(), g); G = yaz(); ok(GM.gostSor(), 'soru çıkıyor'); let r = GM.hReturnSide(); G = yaz();
  ok(r.ok && G.phase === 'draw' && G.players[3].discards.slice(-1)[0].n === 13 && G.players[0].penalty === 0 && !GM.gostSor() && kalan(G.players[0]).length === 11, '"Geri bırak": taş soldakine döndü, ceza yok', r); r = GM.hDraw('deck'); ok(r.ok, 'desteden çekebiliyor');
  // Çift Diz: önce eşiyle, sonra okeyle, en son göstergeyle eşler
  for (const [ad, x, bek] of [['yalnız gösterge varsa göstergeyle', [], 'gost'], ['okey de varsa okeyle (ceza yazdırır)', [OK()], 'wild'], ['eşi varsa eşiyle', [T(S, 13), OK()], 'es']]) {
    G = kur({ el: [...dort(), g12(), T(M, 11), T(K, 4), ...x], yan: T(S, 13) }); const t = al(); GM.hArrange('cift'); const pr = E.rackAnalysis(GM.getG().players[0].slots).pairs.find(p => p.includes(t)), o = pr && pr.find(q => q !== t);
    ok(o && (bek === 'gost' ? o.gost : bek === 'wild' ? o.wild : o.n === 13 && !o.wild), 'Çift Diz: ' + ad, o);
  }
}
{
  // bot: göstergeyle çift için yandan taş almaz (ceza yazdırmaz, desteden çekmekten iyi değildir); alınmış taş kullanılırsa kural aynı
  const g = g12(); let G = kur({ el: [], yan: T(S, 13) }); const B = G.players[0]; B.human = false; B.bot = true; B.slots = null; B.hand = [...dort().filter(Boolean), g, T(M, 11), T(K, 4)]; const t = GM.takeSide(0); GM.openPairs(0, [[t, g], ...[0, 2, 4, 6].map(k => [B.hand[k], B.hand[k + 1]])]);
  ok(B.opened && B.openVal === 5 && G.players[3].penalty === 0, 'bot da göstergeyle açarsa ceza yazılmaz', G.players[3].penLog);
}
console.log(hata ? 'HATA ' + hata : 'YENİ KURAL TESTİ SORUNSUZ'); process.exit(hata ? 1 : 0);
