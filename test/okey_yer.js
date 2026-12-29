// Okeyin ucunu seçme: ne zaman sorulur, gösterilen uçlar ve notlar motorun gerçekten yaptığıyla aynı mı
const E = require('../mobil/src/engine'), GM = require('../mobil/src/game'), OY = require('../mobil/src/okeyYer');
GM.H.wait = () => Promise.resolve();
let hata = 0, say = 0; const ok = (c, m, x) => { say++; if (!c) { hata++; console.log('  HATA ' + m + (x === undefined ? '' : ' → ' + JSON.stringify(x))); } else if (!process.env.SESSIZ) console.log('  ✓ ' + m); };
let id = 900; const T = (c, n, x = {}) => ({ id: id++, c, n, fake: false, wild: false, ...x }), K = 0, S = 1, M = 2, Y = 3, OK = () => T(K, 8, { wild: true });
function kur({ el, masa, kind = 'seri', hard = false }) {
  GM.newGame({ mode: 'klasik', team: false, hands: 1, hard, pen: { rekor: true, okeyCal: true, gosterge: true, herTas: true, yanAc: true }, names: ['Sen', 'a', 'b', 'c'] }); const G = GM.getG(); G.turn = 0; G.phase = 'discard'; G.turnNo = 9; G.okey = { c: K, n: 8 }; G.gosterge = T(K, 7); G.table = []; G.meldSeq = 1;
  const P = G.players[0]; P.bot = false; P.slots = el.concat(new Array(30 - el.length).fill(null)); P.opened = true; P.openKind = kind; P.openVal = 110; P.sideTile = null; P.sideUsed = false; G.players[1].opened = true; G.players[1].openKind = 'seri';
  for (const ts of masa) { const a = E.analyzeMeld(ts); G.table.push({ id: G.meldSeq++, owner: 1, kind: 'series', type: a.type, items: a.items.map(x => ({ ...x, by: 1 })) }); } return G;
}
const wild = G => G.players[0].slots.find(t => t && t.wild), U = (G, k = 0) => OY.uclar(G.players[0], G.table[k], wild(G)), yaz = l => l.map(o => o.side + o.n).join(' ');
const C = (G, id = 1, y = true) => OY.secim(G.players[0], G.table, wild(G), id, y), sorar = (G, k = 0) => OY.ikiUc(G.players[0], G.table[k], wild(G));
const M345 = () => [T(M, 3), T(M, 4), T(M, 5)];

let G = kur({ el: [OK(), T(M, 7), T(S, 3)], masa: [M345()] });   // İsmail'in örneği
ok(yaz(C(G).uc) === 'lo2 hi6', '3-4-5: solda 2, sağda 6', yaz(C(G).uc));
{ const [a, b] = C(G).uc; ok(!a.biter && !a.ek.length && OY.notYaz(a) === null, 'sola: not yok'); ok(b.biter && b.ek[0] === 7 && OY.notYaz(b) === 'Bitersin!', 'sağa: bitersin', b); ok(C(G, 1, false).uc.every(x => x.ek === undefined && OY.notYaz(x) === null), 'yardımsızda not yok'); }
// ne zaman sorulur
G = kur({ el: [OK(), T(M, 1), T(S, 3)], masa: [M345(), [T(K, 13), T(S, 13), T(M, 13)], [T(M, 1), T(M, 2), T(M, 3)], [T(M, 11), T(M, 12), T(M, 13)], [T(K, 6), T(S, 6), T(Y, 6), T(M, 6)], Array.from({ length: 13 }, (_, k) => T(S, k + 1))] });
ok(sorar(G, 0), '3-4-5: sorulur'); ok(!sorar(G, 1) && C(G, 2) === null, '13-13-13: sorulmaz'); ok(!sorar(G, 2) && yaz(U(G, 2)) === 'hi4', '1-2-3: tek uç, sorulmaz'); ok(!sorar(G, 3) && yaz(U(G, 3)) === 'lo10', '11-12-13: tek uç, sorulmaz'); ok(!sorar(G, 4) && !U(G, 4).length, 'dörtlü küt: yer yok'); ok(!sorar(G, 5), '1-13: yer yok');
{ const f = GM.hProcess([wild(G).id], 2, 'lo'); ok(f.ok && G.table[1].items.length === 4 && G.table[1].items.some(x => x.t.wild && x.c === Y), '13-13-13: okey doğrudan sarı 13 oldu', f); }
// notlar
G = kur({ el: [OK(), T(M, 7), T(S, 3), T(Y, 9)], masa: [M345()] }); ok(OY.notYaz(C(G).uc[1]) === '7 de girer', 'bir taş fazla: "7 de girer"', C(G).uc[1]);
G = kur({ el: [OK(), T(M, 7), T(M, 8), T(M, 9), T(S, 3), T(Y, 9)], masa: [M345()] }); ok(OY.notYaz(C(G).uc[1]) === '7, 8, 9 da girer', 'üç taş: "7, 8, 9 da girer"', OY.notYaz(C(G).uc[1]));
G = kur({ el: [OK(), T(S, 3)], masa: [M345()] }); ok(C(G).uc.every(x => x.hepsi && OY.notYaz(x) === null), 'elde tek taş kalıyor: iki uçta da biter, bir kez söylenir', C(G).uc);
G = kur({ el: [OK(), T(M, 6), T(M, 7), T(S, 3), T(Y, 9)], masa: [M345()] }); ok(C(G).uc.every(x => OY.notYaz(x) === null), '6 ve 7 zaten girebiliyor: "de girer" denmez', C(G).uc);
G = kur({ el: [OK(), T(M, 7), T(M, 8), T(S, 3), T(Y, 9)], masa: [M345(), [T(K, 8), T(S, 8), T(Y, 8)], [T(K, 7), T(S, 7), T(Y, 7)]] }); ok(!C(G).uc[1].ek.length, 'ikisi de başka yere giriyor: yazılmaz', C(G).uc[1]); G.table.splice(1, 1); ok(C(G).uc[1].ek.join() === '7,8', '8 ancak burada, 7 aradan geçer: ikisi de yazılır', C(G).uc[1]);
G = kur({ el: [OK(), T(M, 6), T(S, 3)], masa: [M345()] }); { const u = C(G).uc; ok(u[0].biter && !u[1].biter, '6 elinde: okeyi sola koyarsa biter, sağa koyarsa 6 dışarıda kalır', u); }
G = kur({ el: [OK(), T(S, 10), T(S, 11), T(S, 12), T(M, 7), T(Y, 1)], masa: [M345()] }); { const u = C(G).uc; ok(u[1].biter && !u[0].biter, 'eldeki per de inince sağda biter, solda bitmez', u); }
// çift açan: bir turda bir uca en çok 2 taş
G = kur({ el: [OK(), T(M, 7), T(S, 3)], masa: [M345()], kind: 'cift' }); G.table[0].lim = { turn: 9, by: 0, lo: 0, hi: 2 }; ok(!sorar(G) && yaz(U(G)) === 'lo2', 'çift açan sağa 2 taş işlemiş: yalnız sol, sorulmaz'); G.table[0].lim = { turn: 9, by: 0, lo: 0, hi: 1 }; ok(!C(G).uc[1].ek.length, 'çift açanın ucunda 1 yer kalmış: 7 için söz verilmez', C(G).uc[1]);
G.players[0].opened = false; ok(!sorar(G) && C(G) === null, 'el açılmadıysa sorulmaz');
// okey hangi pere bırakıldı
{ G = kur({ el: [OK(), T(M, 7), T(S, 3)], masa: [M345(), [T(K, 13), T(S, 13), T(M, 13)], [T(Y, 6), T(Y, 7), T(Y, 8)], [T(K, 6), T(S, 6), T(Y, 6), T(M, 6)], [T(M, 11), T(M, 12), T(M, 13)]] }); const P = G.players[0], t = P.slots[0], R = [['1', { x: 100, y: 100, w: 43, h: 19 }], ['2', { x: 100, y: 126, w: 43, h: 19 }], ['3', { x: 165, y: 100, w: 43, h: 19 }], ['4', { x: 165, y: 126, w: 43, h: 19 }], ['5', { x: 400, y: 100, w: 60, h: 27 }]];
  const H = (x, y) => OY.hedef(P, G.table, t, R, x, y, 45, 44, 8); ok(H(121, 109) === 1, 'perin üstü: o per', H(121, 109)); ok(H(121, 135) === 2, '13-13-13 üstü: o per', H(121, 135)); ok(H(150, 109) === 1, '5\'in hemen sağı: 3-4-5'); ok(H(186, 135) === 4, 'dolu perin üstü: o per (komşuya kaymaz)'); ok(H(80, 109) === 1, '3\'ün solu: 3-4-5'); ok(H(75, 135) === null, '13-13-13\'ün uzağı: hiçbiri (eskisi gibi)', H(75, 135)); ok(H(385, 113) === null, 'tek ucu boş serinin uzağı: hiçbiri'); ok(H(300, 300) === null, 'boş yer: hiçbiri');
  // 3-4-5'in hemen sağında tek ucu boş 11-12-13 ya da 13-13-13 varken
  for (const [n, ad] of [['5', '11-12-13'], ['2', '13-13-13']]) { const R2 = [['1', { x: 100, y: 100, w: 43, h: 19 }], [n, { x: 159, y: 100, w: 43, h: 19 }]], H2 = x => OY.hedef(P, G.table, t, R2, x, 109, 45, 44, 8); ok(H2(150) === 1 && H2(162) === 1, '5\'in hemen sağına bitişik: 3-4-5 sorulur (' + ad + ' yanındayken)', [H2(150), H2(162)]); ok(H2(181) === +n && H2(176) === +n, ad + '\'ün ortası: o per', [H2(176), H2(181)]); } }

// rastgele oyunlar: gösterilen her uç motorda aynen oluyor mu, notlar doğru mu; sorulmayan perlerde motor tek yere koyuyor mu
(async () => {
  const N = +process.argv[2] || 150, SEED = +process.argv[3] || 3; let dur = 0, yer = 0, ekSay = 0, bitSay = 0, yanSay = 0, tekSay = 0; const eski = hata; const sessiz = (c, m, x) => { if (!c) { hata++; if (hata < 12) console.log('  HATA ' + m + ' → ' + JSON.stringify(x)); } };
  for (let k = 0; k < N; k++) {
    E.setRng(E.mulberry(SEED * 1009 + k)); const R = E.mulberry(SEED * 77 + k); GM.newGame({ mode: k % 2 ? 'katlamali' : 'klasik', team: k % 3 === 0, hands: 1, hard: false, pen: { rekor: true, okeyCal: true, gosterge: true, herTas: true, yanAc: true } }); const G = GM.getG();
    // masayı rastgele kur: gerçek deste dağıtılıp 4 oyuncunun perleri indirilir
    const deste = [].concat(...G.players.map(p => GM.handOf(p)), G.deck); G.table = []; let kalan = deste.slice();
    for (let q = 0; q < 4; q++) { const el = kalan.splice(0, 16 + Math.floor(R() * 8)), pl = E.bestSeries(el.filter(t => !t.wild)); for (const m of pl.melds) for (const b of E.seriBol(m)) G.table.push({ id: G.meldSeq++, owner: q, kind: 'series', type: b.type, items: b.items.map(x => ({ ...x, by: q })) }); kalan.push(...pl.leftover, ...el.filter(t => t.wild)); }
    const w = kalan.find(t => t.wild); if (!w || !G.table.length) continue; kalan = kalan.filter(t => t !== w); for (let i = kalan.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [kalan[i], kalan[j]] = [kalan[j], kalan[i]]; } const n = 1 + Math.floor(R() * 7), el = [w].concat(kalan.slice(0, n));
    G.turn = 0; G.phase = 'discard'; G.turnNo = 40; const P = G.players[0]; P.bot = false; P.human = true; P.slots = el.concat(new Array(30 - el.length).fill(null)); P.hand = undefined; P.opened = true; P.openedThisTurn = false; P.openKind = k % 4 === 3 ? 'cift' : 'seri'; P.openVal = 110; P.sideTile = null; P.sideUsed = false; P.pend = null; G.players.forEach((p, i) => { if (i) { p.opened = true; p.openKind = 'seri'; } });
    if (k % 5 === 0 && el.length > 2) { const y = P.slots.indexOf(el[1]); P.slots[y] = null; G.players[3].discards = [el[1]]; G.phase = 'draw'; if (GM.hDraw('side').ok) yanSay++; }   // yandan taş alınmış: o taş kullanılmadan el bitmez
    const st = GM.exportState(); dur++;
    const li = G.table.map(m => ({ id: m.id, uc: OY.uclar(P, m, w), a: OY.secim(P, G.table, w, m.id, true) })); sessiz(GM.exportState() === st, 'hesap masayı değiştirmedi', k);
    for (const { id, uc, a } of li) {
      sessiz(!!a === (uc.length === 2), 'iki uç varsa sorulur, yoksa sorulmaz', [k, id, uc.length]);
      if (!a) { for (const side of ['lo', 'hi']) { tekSay++; GM.importState(st); const r = GM.hProcess([w.id], id, side), it = GM.getG().table.find(m => m.id === id).items.find(x => x.t.id === w.id); sessiz(uc.length ? r.ok && it && (uc[0].side === 'set' ? it.c === uc[0].c : it.p === uc[0].n) : !r.ok, 'sorulmayan perde tek yere kondu', [k, id, uc, r]); } continue; }
      for (const o of a.uc) { yer++; GM.importState(st); const r = GM.hProcess([w.id], id, o.side), it = GM.getG().table.find(x => x.id === id).items.find(x => x.t.id === w.id);
        sessiz(r.ok && it && it.p === o.n, 'okey gösterilen uca girdi', [k, id, o, r]);
        for (const nn of o.ek || []) { ekSay++; const p = GM.getG().players[0], t = p.slots.find(x => x && !x.wild && x.n === nn && x.c === o.c), q = t && GM.hProcess([t.id], id, o.side); sessiz(q && q.ok && GM.getG().table.find(x => x.id === id).items.some(x => x.t.id === t.id), 'söylenen taş arkasından girdi', [k, o, nn, q]); }
        if (o.biter || o.hepsi) { bitSay++; let bit = false; for (const sira of [['hProcessAll'], ['hArrange', 'hProcessAll', 'hArrange', 'hLay', 'hProcessAll'], ['hArrange', 'hLay', 'hProcessAll']]) { GM.importState(st); GM.hProcess([w.id], id, o.side); for (const f of sira) GM[f]('seri'); const e = GM.getG().players[0].slots.filter(Boolean); if (e.length === 1) { const d = GM.hDiscard(e[0].id); if (d.ok && GM.getG().phase === 'over') bit = true; } } sessiz(bit, '"bitersin" denen uçta gerçekten bitti', [k, id, o]); } }
    }
    GM.importState(st);
  }
  console.log('rastgele: ' + dur + ' masa (' + yanSay + ' yandan alınmış), ' + yer + ' uç, ' + tekSay + ' sorulmayan, ' + ekSay + ' "de girer", ' + bitSay + ' "bitersin"' + (hata === eski ? ', hepsi motorla aynı' : ''));
  console.log(hata ? 'HATA ' + hata : 'OKEY YERİ TESTİ SORUNSUZ (' + say + ' sabit denetim)'); process.exit(hata ? 1 : 0);
})();
