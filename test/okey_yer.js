// Okeyi masaya koyma seçimi: gösterilen yerler ve notlar motorun gerçekten yaptığıyla aynı mı
const E = require('../mobil/src/engine'), GM = require('../mobil/src/game'), OY = require('../mobil/src/okeyYer');
GM.H.wait = () => Promise.resolve();
let hata = 0, say = 0; const ok = (c, m, x) => { say++; if (!c) { hata++; console.log('  HATA ' + m + (x === undefined ? '' : ' → ' + JSON.stringify(x))); } else if (!process.env.SESSIZ) console.log('  ✓ ' + m); };
let id = 900; const T = (c, n, x = {}) => ({ id: id++, c, n, fake: false, wild: false, ...x }), K = 0, S = 1, M = 2, Y = 3, OK = () => T(K, 8, { wild: true });
function kur({ el, masa, kind = 'seri', hard = false }) {
  GM.newGame({ mode: 'klasik', team: false, hands: 1, hard, pen: { rekor: true, okeyCal: true, gosterge: true, herTas: true, yanAc: true }, names: ['Sen', 'a', 'b', 'c'] }); const G = GM.getG(); G.turn = 0; G.phase = 'discard'; G.turnNo = 9; G.okey = { c: K, n: 8 }; G.gosterge = T(K, 7); G.table = []; G.meldSeq = 1;
  const P = G.players[0]; P.bot = false; P.slots = el.concat(new Array(30 - el.length).fill(null)); P.opened = true; P.openKind = kind; P.openVal = 110; P.sideTile = null; P.sideUsed = false; G.players[1].opened = true; G.players[1].openKind = 'seri';
  for (const ts of masa) { const a = E.analyzeMeld(ts); G.table.push({ id: G.meldSeq++, owner: 1, kind: 'series', type: a.type, items: a.items.map(x => ({ ...x, by: 1 })) }); } return G;
}
const U = (G, k = 0) => OY.uclar(G.players[0], G.table[k], G.players[0].slots.find(t => t && t.wild)), yaz = l => l.map(o => o.side + o.n).join(' ');
const L = (G, ids, y = true) => OY.liste(G.players[0], G.table, G.players[0].slots.find(t => t && t.wild), ids.map(i => ({ id: i })), y);

let o = OK(), G = kur({ el: [o, T(M, 7), T(S, 3)], masa: [[T(M, 3), T(M, 4), T(M, 5)]] });   // İsmail'in örneği
ok(yaz(U(G)) === 'lo2 hi6', '3-4-5: solda 2, sağda 6', yaz(U(G)));
{ const [a] = L(G, [1]); ok(!a.uc[0].biter && !a.uc[0].ek.length && OY.notYaz(a.uc[0]) === null, 'sola: not yok'); ok(a.uc[1].biter && a.uc[1].ek[0] === 7 && OY.notYaz(a.uc[1]) === 'Bitersin!', 'sağa: 7 de girer, bitersin', a.uc[1]); ok(L(G, [1], false)[0].uc.every(x => x.ek === undefined && OY.notYaz(x) === null), 'yardımsızda not yok'); }
G = kur({ el: [OK(), T(M, 7), T(S, 3), T(Y, 9)], masa: [[T(M, 3), T(M, 4), T(M, 5)]] }); ok(OY.notYaz(L(G, [1])[0].uc[1]) === '7 de girer', 'bir taş fazla: "7 de girer"', L(G, [1])[0].uc[1]);
G = kur({ el: [OK(), T(M, 7), T(M, 8), T(M, 9), T(S, 3), T(Y, 9)], masa: [[T(M, 3), T(M, 4), T(M, 5)]] }); ok(OY.notYaz(L(G, [1])[0].uc[1]) === '7, 8, 9 da girer', 'üç taş: "7, 8, 9 da girer"', OY.notYaz(L(G, [1])[0].uc[1]));
G = kur({ el: [OK(), T(S, 3)], masa: [[T(M, 3), T(M, 4), T(M, 5)]] }); ok(L(G, [1])[0].uc.every(x => x.hepsi && OY.notYaz(x) === null), 'elde tek taş kalıyor: iki uç da bitirir, bir kez söylenir', L(G, [1])[0].uc);
G = kur({ el: [OK(), T(M, 1), T(S, 3)], masa: [[T(M, 1), T(M, 2), T(M, 3)], [T(M, 11), T(M, 12), T(M, 13)], [T(K, 5), T(S, 5), T(Y, 5)], [T(K, 6), T(S, 6), T(Y, 6), T(M, 6)], Array.from({ length: 13 }, (_, k) => T(S, k + 1))] });
ok(yaz(U(G, 0)) === 'hi4', '1-2-3: yalnız sağ'); ok(yaz(U(G, 1)) === 'lo10', '11-12-13: yalnız sol'); ok(yaz(U(G, 2)) === 'set5' && U(G, 2)[0].c === M, 'üçlü küt: eksik renk (mavi 5)', U(G, 2)); ok(!U(G, 3).length, 'dörtlü küt: yer yok'); ok(!U(G, 4).length, '1-13: yer yok');
G = kur({ el: [OK(), T(M, 7), T(S, 3)], masa: [[T(M, 3), T(M, 4), T(M, 5)]], kind: 'cift' }); G.table[0].lim = { turn: 9, by: 0, lo: 0, hi: 2 }; ok(yaz(U(G)) === 'lo2', 'çift açan sağa 2 taş işlemiş: yalnız sol'); G.table[0].lim = { turn: 9, by: 0, lo: 0, hi: 1 }; ok(!L(G, [1])[0].uc[1].ek.length, 'çift açanın ucunda 1 yer kalmış: 7 için söz verilmez', L(G, [1])[0].uc[1]);
G.players[0].opened = false; ok(!U(G).length, 'el açılmadıysa seçim yok');
G = kur({ el: [OK(), T(S, 10), T(S, 11), T(S, 12), T(M, 7), T(Y, 1)], masa: [[T(M, 3), T(M, 4), T(M, 5)]] }); { const u = L(G, [1])[0].uc; ok(u[1].biter && !u[0].biter, 'eldeki per de inince sağda biter, solda bitmez', u); }
G = kur({ el: [OK(), T(M, 6), T(M, 7), T(S, 3), T(Y, 9)], masa: [[T(M, 3), T(M, 4), T(M, 5)]] }); ok(L(G, [1])[0].uc.every(x => OY.notYaz(x) === null), '6 ve 7 zaten girebiliyor: "de girer" denmez', L(G, [1])[0].uc);
G = kur({ el: [OK(), T(M, 7), T(M, 8), T(S, 3), T(Y, 9)], masa: [[T(M, 3), T(M, 4), T(M, 5)], [T(K, 8), T(S, 8), T(Y, 8)], [T(K, 7), T(S, 7), T(Y, 7)]] }); ok(!L(G, [1])[0].uc[1].ek.length, 'ikisi de başka yere giriyor: yazılmaz', L(G, [1])[0].uc[1]); G.table.splice(1, 1); ok(L(G, [1])[0].uc[1].ek.join() === '7,8', '8 ancak burada, 7 aradan geçer: ikisi de yazılır', L(G, [1])[0].uc[1]);
G = kur({ el: [OK(), T(M, 6), T(S, 3)], masa: [[T(M, 3), T(M, 4), T(M, 5)]] }); { const u = L(G, [1])[0].uc; ok(u[0].biter && !u[1].biter, '6 elinde: okeyi sola koyarsa biter, sağa koyarsa 6 dışarıda kalır', u); }
G = kur({ el: [OK(), T(M, 7), T(S, 3)], masa: [[T(M, 3), T(M, 4), T(M, 5)], [T(K, 7), T(S, 7), T(Y, 7)]] }); ok(L(G, [1, 2]).flatMap(a => a.uc).filter(x => x.hepsi).length === 0 && L(G, [1])[0].uc.every(x => x.hepsi), '7 başka yere de giriyorsa 3-4-5\'in iki ucu da bitirir', L(G, [1, 2]).map(a => a.uc));

// çevredeki perler
{ G = kur({ el: [OK(), T(M, 7), T(S, 3)], masa: [[T(M, 3), T(M, 4), T(M, 5)], [T(K, 13), T(S, 13), T(M, 13)], [T(Y, 6), T(Y, 7), T(Y, 8)], [T(K, 6), T(S, 6), T(Y, 6), T(M, 6)], [T(M, 11), T(M, 12), T(M, 13)]] }); const P = G.players[0], t = P.slots[0], R = [['1', { x: 100, y: 100, w: 43, h: 19 }], ['2', { x: 100, y: 122, w: 43, h: 19 }], ['3', { x: 148, y: 100, w: 43, h: 19 }], ['4', { x: 148, y: 122, w: 43, h: 19 }], ['5', { x: 400, y: 100, w: 60, h: 27 }]];
  const A = (x, y) => OY.adaylar(P, G.table, t, R, x, y, 45, 44).map(a => a.id).join(); ok(A(121, 109).split(',')[0] === '1', 'perin üstüne: önce o per', A(121, 109)); ok(A(158, 109).split(',').includes('1'), '5\'in sağına bitişik: 3-4-5 yine listede', A(158, 109)); ok(!A(170, 131).split(',').includes('4'), 'dolu küt listede yok'); ok(A(300, 300) === '', 'boş yere: liste boş');
  let l = OY.adaylar(P, G.table, t, R, 430, 113, 45, 44); ok(JSON.stringify(OY.dogrudan(P, G.table, t, l, 8)) === '{"id":5,"side":"lo"}', 'tek per tek yer: sormadan', OY.dogrudan(P, G.table, t, l, 8)); l = OY.adaylar(P, G.table, t, R, 480, 113, 45, 44); ok(l.length === 1 && OY.dogrudan(P, G.table, t, l, 8) === null, 'uzağına bırakıldıysa sorar'); l = OY.adaylar(P, G.table, t, [R[0]], 121, 109, 45, 44); ok(OY.dogrudan(P, G.table, t, l, 8) === null, 'iki ucu da boş: sorar'); }

// kart dizilişi: hiçbir boyda taşmaz, taşlar dokunulacak kadar büyük kalır
{ const per = (n, uc, not) => ({ m: { items: new Array(n).fill(0) }, uc: new Array(uc).fill(0).map((_, k) => ({ ek: not && !k ? [7] : [] })) }), { OL } = OY; let enKucuk = 99, tasma = 0;
  const olc = (d, W, H) => { let h = 0; d.satir.forEach((s, k) => { let w = 0; s.forEach((a, j) => { const n = a.m.items.length + a.uc.length; w += (j ? OL.kutuAra : 0) + 2 * OL.pay + n * d.w + (n - 1) * OL.ara + a.uc.length * OL.bos; }); h += (k ? OL.satirAra : 0) + 2 * OL.pay + d.w * OL.oran + (d.not[k] ? OL.not : 0); if (w > W + 0.01) tasma++; }); if (h > H + 0.01) tasma++; };
  for (let a = 3; a <= 12; a++) for (let b = 0; b <= 12; b += b ? 3 : 3) for (const c of [0, 3, 5]) for (const e of [0, 4]) for (const not of [false, true]) { const l = [per(a, a > 11 ? 1 : 2, not)]; if (b) l.push(per(b, b > 11 ? 1 : 2, not)); if (b && c) l.push(per(c, 1)); if (b && c && e) l.push(per(e, 2, not)); const d = OY.dizilis(l, 160, 41); olc(d, 160, 41); if (d.satir.flat().length !== l.length) tasma++; if (a <= 6 && b <= 6) enKucuk = Math.min(enKucuk, d.w); }
  ok(!tasma, 'diziliş hiçbir durumda taşmıyor'); ok(enKucuk > 8.5, 'sıradan perlerde taş en az ' + enKucuk.toFixed(1) + 'u'); const d1 = OY.dizilis([per(3, 2, true)], 160, 41); ok(d1.w === OL.enBuyuk && d1.satir.length === 1, 'tek per: en büyük boy'); ok(OY.dizilis([per(3, 2), per(3, 1), per(3, 1), per(4, 2)], 160, 41).satir.map(s => s.length).join() === '2,2', 'dört per: 2 + 2'); }

// rastgele oyunlar: gösterilen her yer motorda aynen oluyor mu, notlar doğru mu
(async () => {
  const N = +process.argv[2] || 150, SEED = +process.argv[3] || 3; let dur = 0, yer = 0, ekSay = 0, bitSay = 0, yanSay = 0; const eski = hata; const sessiz = (c, m, x) => { if (!c) { hata++; if (hata < 12) console.log('  HATA ' + m + ' → ' + JSON.stringify(x)); } };
  for (let k = 0; k < N; k++) {
    E.setRng(E.mulberry(SEED * 1009 + k)); const R = E.mulberry(SEED * 77 + k); GM.newGame({ mode: k % 2 ? 'katlamali' : 'klasik', team: k % 3 === 0, hands: 1, hard: false, pen: { rekor: true, okeyCal: true, gosterge: true, herTas: true, yanAc: true } }); const G0 = GM.getG();
    // masayı rastgele kur: çok açık durum üretmek için gerçek deste dağıtılıp 4 oyuncunun perleri indirilir
    const deste = E.shuffle ? [].concat(...G0.players.map(p => GM.handOf(p)), G0.deck) : []; const G = G0; G.table = []; let kalan = deste.slice();
    for (let q = 0; q < 4; q++) { const el = kalan.splice(0, 16 + Math.floor(R() * 8)), pl = E.bestSeries(el.filter(t => !t.wild)); for (const m of pl.melds) for (const b of E.seriBol(m)) G.table.push({ id: G.meldSeq++, owner: q, kind: 'series', type: b.type, items: b.items.map(x => ({ ...x, by: q })) }); kalan.push(...pl.leftover, ...el.filter(t => t.wild)); }
    const w = kalan.find(t => t.wild); if (!w || !G.table.length) continue; kalan = kalan.filter(t => t !== w); for (let i = kalan.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [kalan[i], kalan[j]] = [kalan[j], kalan[i]]; } const n = 1 + Math.floor(R() * 7), el = [w].concat(kalan.slice(0, n));
    G.turn = 0; G.phase = 'discard'; G.turnNo = 40; const P = G.players[0]; P.bot = false; P.human = true; P.slots = el.concat(new Array(30 - el.length).fill(null)); P.hand = undefined; P.opened = true; P.openedThisTurn = false; P.openKind = k % 4 === 3 ? 'cift' : 'seri'; P.openVal = 110; P.sideTile = null; P.sideUsed = false; P.pend = null; G.players.forEach((p, i) => { if (i) { p.opened = true; p.openKind = 'seri'; } });
    if (k % 5 === 0 && el.length > 2) { const y = P.slots.indexOf(el[1]); P.slots[y] = null; G.players[3].discards = [el[1]]; G.phase = 'draw'; if (GM.hDraw('side').ok) yanSay++; }   // yandan taş alınmış: o taş kullanılmadan el bitmez
    const st = GM.exportState(); dur++;
    const li = OY.liste(P, G.table, w, G.table.map(m => ({ id: m.id })), true).map(a => ({ id: a.id, uc: a.uc.map(o => ({ ...o })) }));
    sessiz(GM.exportState() === st, 'hesap masayı değiştirmedi', k);
    for (const a of li) for (const o of a.uc) { yer++; GM.importState(st); let g = GM.getG(), p = g.players[0]; const m0 = g.table.find(m => m.id === a.id); const r = GM.hProcess([w.id], a.id, o.side); g = GM.getG(); p = g.players[0]; const m = g.table.find(x => x.id === a.id), it = m.items.find(x => x.t.id === w.id);
      sessiz(r.ok && it && (o.side === 'set' ? it.c === o.c : it.p === o.n) && m.items[0].c !== undefined, 'okey gösterilen yere girdi', [k, a, o, r]);
      for (const nn of o.ek || []) { ekSay++; const t = p.slots.find(x => x && !x.wild && x.n === nn && x.c === o.c); const q = t && GM.hProcess([t.id], a.id, o.side); sessiz(q && q.ok && GM.getG().table.find(x => x.id === a.id).items.some(x => x.t.id === t.id), 'söylenen taş arkasından girdi', [k, o, nn, q]); p = GM.getG().players[0]; }
      if (o.biter || o.hepsi) { bitSay++; let bit = false; for (const sira of [['hProcessAll'], ['hArrange', 'hProcessAll', 'hArrange', 'hLay', 'hProcessAll'], ['hArrange', 'hLay', 'hProcessAll']]) { GM.importState(st); GM.hProcess([w.id], a.id, o.side); for (const f of sira) GM[f]('seri'); const e = GM.getG().players[0].slots.filter(Boolean); if (e.length === 1) { const d = GM.hDiscard(e[0].id); if (d.ok && GM.getG().phase === 'over') bit = true; } } sessiz(bit, '"bitersin" denen yerde gerçekten bitti', [k, a.id, o]); } }
    GM.importState(st);
  }
  console.log('rastgele: ' + dur + ' masa (' + yanSay + ' yandan alınmış), ' + yer + ' yer denendi, ' + ekSay + ' "de girer", ' + bitSay + ' "bitersin"' + (hata === eski ? ', hepsi motorla aynı' : ''));
  console.log(hata ? 'HATA ' + hata : 'OKEY YERİ TESTİ SORUNSUZ (' + say + ' sabit denetim)'); process.exit(hata ? 1 : 0);
})();
