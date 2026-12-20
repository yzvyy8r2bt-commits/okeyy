// Bot akıl oyunları birim testleri: kurulmuş el durumlarında botun doğru hamleyi yaptığını denetler.
// node test/bot_akil.js
globalThis.BOT_ENV = { ILERI_SEYREK: 1 };
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
GM.H.wait = () => Promise.resolve();
let hata = 0; const ok = (c, m) => { if (!c) { console.log('HATA', m); hata++; } else console.log('  ✓', m); };
let ID = 1000;
const T = (c, n) => ({ id: ID++, c, n, fake: false, wild: false });
const OK = () => ({ id: ID++, c: 0, n: 5, fake: false, wild: true });
// boş bir masa kur: herkes bot, sıra i'de, çekme aşaması
function kur(i, pen, ayar) {
  E.setRng(E.mulberry(5));
  const G = GM.newGame({ mode: 'klasik', team: false, hands: 1, pen }, { allBots: true });
  G.epoch += 1000;   // newGame'in başlattığı otomatik akışı durdur
  G.phase = 'draw'; G.turn = i; G.turnNo = 20; G.table = [];
  G.okey = { c: 0, n: 5 };
  for (const P of G.players) { P.hand = []; P.discards = []; P.opened = false; P.openKind = null; P.penLog = []; P.penalty = 0; }
  ayar(G);
  return G;
}
const meld = (owner, type, tiles, wildAs) => ({ id: 900 + ID++, owner, kind: 'series', type, items: tiles.map((t, k) => ({ t, c: t.wild ? wildAs.c : t.c, n: t.wild ? wildAs.n : t.n, p: type === 'run' ? (t.wild ? wildAs.n : t.n) : undefined, by: owner })) });
(async () => {
  // 1) El açık bot elde biriken peri indirip eli bitirir
  {
    const G = kur(1, {}, G => {
      const P = G.players[1]; P.opened = true; P.openKind = 'seri'; P.openVal = 110;
      P.hand = [T(0, 8), T(0, 9), T(0, 10)];
      G.deck = [T(3, 2), T(3, 3), T(3, 4), T(1, 12), T(2, 12)];
      G.players[0].hand = [T(1, 1), T(1, 2)]; G.players[2].hand = [T(2, 1)]; G.players[3].hand = [T(2, 2)];
    });
    G.deck.reverse();   // ilk çekilecek: Mavi 2 (işe yaramaz)
    await GM.botTurn(1);
    ok(G.phase === 'over' && G.hands.length && G.hands[0].winner === 1, 'K8-K9-K10 indirip son taşı atarak bitirdi');
  }
  // 2) Çift açmış bot (her taş cezalı) okeyini masadaki pere işlemez, saklar
  {
    const G = kur(1, { herTas: true, yanAc: true }, G => {
      const P = G.players[1]; P.opened = true; P.openKind = 'cift'; P.openVal = 5;
      P.hand = [OK(), T(1, 3), T(2, 7), T(3, 9), T(1, 11)];
      G.table.push(meld(2, 'set', [T(0, 6), T(1, 6), T(2, 6)]));
      G.players[2].opened = true; G.players[2].openKind = 'seri';
      G.deck = []; for (let k = 0; k < 12; k++) G.deck.push(T(3, 1));
      G.players[0].hand = [T(0, 1), T(0, 2), T(0, 3), T(0, 4), T(0, 13), T(1, 13)]; G.players[2].hand = [T(2, 1), T(2, 2), T(2, 3), T(2, 4), T(2, 13)]; G.players[3].hand = [T(3, 2), T(3, 3), T(3, 4), T(3, 5), T(3, 13)];
    });
    await GM.botTurn(1);
    ok(G.players[1].hand.some(t => t.wild), 'okey elde saklandı');
    ok(!G.table.some(m => m.items.some(x => x.t.wild)), 'okey masaya işlenmedi');
  }
  // 3) Çift açmış bot, solundaki 5+ taş atınca okeyle çift yapıp ceza yazdırır
  {
    const G = kur(1, { herTas: true, yanAc: true }, G => {
      const P = G.players[1]; P.opened = true; P.openKind = 'cift'; P.openVal = 5;
      P.hand = [OK(), T(1, 3), T(2, 7), T(3, 9), T(1, 11)];
      G.players[0].discards = [T(2, 12)];
      G.deck = []; for (let k = 0; k < 12; k++) G.deck.push(T(3, 1));
      G.players[0].hand = [T(0, 1), T(0, 2), T(0, 3), T(0, 4), T(0, 13), T(1, 13)]; G.players[2].hand = [T(2, 1), T(2, 2), T(2, 3), T(2, 4), T(2, 13)]; G.players[3].hand = [T(3, 2), T(3, 3), T(3, 4), T(3, 5), T(3, 13)];
    });
    await GM.botTurn(1);
    const e = G.players[0].penLog.find(x => x.k === 'side');
    ok(e && e.amt === 240, 'soldakine 12×20 = 240 ceza (' + (e && e.amt) + ')');
  }
  // 4) Son sırasında okeyi eşi çıkmış en yüksek taşla çift indirir
  {
    const G = kur(1, { herTas: true, yanAc: true }, G => {
      const P = G.players[1]; P.opened = true; P.openKind = 'cift'; P.openVal = 5;
      const m11 = T(1, 11);
      P.hand = [OK(), T(1, 3), T(2, 7), T(3, 9), m11];
      G.players[2].discards = [T(1, 11)];   // Mavi(1) 11'in eşi çıkmış
      G.deck = [T(3, 1), T(3, 1)];
      G.players[0].hand = [T(0, 2), T(0, 3), T(0, 4), T(0, 13), T(1, 13)]; G.players[2].hand = [T(2, 1), T(2, 2), T(2, 3), T(2, 4), T(2, 13)]; G.players[3].hand = [T(3, 2), T(3, 3), T(3, 4), T(3, 5), T(3, 13)];
    });
    await GM.botTurn(1);
    const pr = G.table.find(m => m.kind === 'pair' && m.items.some(x => x.t.wild));
    ok(pr && pr.items.some(x => !x.t.wild && x.t.n === 11), 'okey eşi çıkmış 11 ile çift indirildi');
  }
  // 5) Rakibin 3 taşı kaldı: çift açmış bot okeyi saklamaz, çalınamaz yere (eşi çıkmış taşla çift) koyar
  {
    const G = kur(1, { herTas: true, yanAc: true }, G => {
      const P = G.players[1]; P.opened = true; P.openKind = 'cift'; P.openVal = 5;
      P.hand = [OK(), T(1, 3), T(2, 7), T(3, 9), T(1, 11)];
      G.players[2].discards = [T(2, 7)];   // 7'nin eşi çıkmış
      G.deck = []; for (let k = 0; k < 12; k++) G.deck.push(T(3, 1));
      G.players[3].opened = true; G.players[3].openKind = 'seri';
      G.players[0].hand = [T(0, 1), T(0, 2), T(0, 3), T(0, 4), T(0, 13), T(1, 13)]; G.players[2].hand = [T(2, 1), T(2, 2), T(2, 3), T(2, 4), T(2, 13)]; G.players[3].hand = [T(3, 2), T(3, 3), T(3, 4)];
    });
    await GM.botTurn(1);
    const pr = G.table.find(m => m.kind === 'pair' && m.items.some(x => x.t.wild));
    ok(!G.players[1].hand.some(t => t.wild) && pr && pr.items.some(x => !x.t.wild && x.t.n === 7), 'rakipte 3 taş: okey eşi çıkmış 7 ile garantiye alındı');
  }
  // 6) Seri açmış bot sonradan okey çekince okeyi serinin ucuna (Siyah 1 gibi) boşa işlemez, elde tutar
  {
    const G = kur(1, { herTas: true, yanAc: true }, G => {
      const P = G.players[1]; P.opened = true; P.openKind = 'seri'; P.openVal = 105;
      P.hand = [T(0, 3), T(1, 9), T(2, 11), T(3, 13), T(0, 7), T(2, 6)];
      G.table.push(meld(1, 'run', [T(1, 2), T(1, 3), T(1, 4), T(1, 5)]));
      G.deck = []; for (let k = 0; k < 11; k++) G.deck.push(T(3, 1)); G.deck.push(OK());
      G.players[0].hand = [T(0, 1), T(0, 2), T(0, 4), T(0, 5), T(0, 13), T(1, 13), T(2, 2)]; G.players[2].hand = [T(2, 1), T(2, 2), T(2, 3), T(2, 4), T(2, 13), T(2, 8)]; G.players[3].hand = [T(3, 2), T(3, 3), T(3, 4), T(3, 5), T(3, 13), T(3, 8)];
    });
    await GM.botTurn(1);
    ok(G.players[1].hand.some(t => t.wild) && !G.table.some(m => m.items.some(x => x.t.wild)), 'okey boşa işlenmedi, elde tutuldu');
  }
  // 7) Her taş cezalı: seri açmış bot okeyi cezaya saklar; soldan 7 gelince eldeki 7 ve okeyle 3'lü per indirip 70 ceza yazdırır
  {
    const G = kur(1, { herTas: true, yanAc: true }, G => {
      const P = G.players[1]; P.opened = true; P.openKind = 'seri'; P.openVal = 105;
      P.hand = [OK(), T(0, 7), T(1, 2), T(2, 11), T(3, 13), T(2, 4)];
      G.players[0].discards = [T(1, 7)];
      G.deck = []; for (let k = 0; k < 12; k++) G.deck.push(T(3, 1));
      G.players[0].hand = [T(0, 1), T(0, 2), T(0, 4), T(0, 5), T(0, 13), T(1, 13)]; G.players[2].hand = [T(2, 1), T(2, 2), T(2, 3), T(2, 5), T(2, 13), T(2, 8)]; G.players[3].hand = [T(3, 2), T(3, 3), T(3, 4), T(3, 5), T(3, 12), T(3, 8)];
    });
    await GM.botTurn(1);
    const e = G.players[0].penLog.find(x => x.k === 'side');
    ok(e && e.amt === 70, 'soldakine 7×10 = 70 ceza, okey 3lü perde (' + (e && e.amt) + ')');
  }
  // 8) Süresi dolan oyuncu: çektiği işlek taşı değil en küçük taşı atar; 2 dolunca 10 sn, 3 dolunca 5 sn, 4. kez atılır → kukla bot
  {
    const G = kur(0, {}, G => {
      const P = G.players[0]; P.human = true; P.bot = false;
      const hand = [T(1, 9), T(2, 4), T(0, 12), OK(), T(3, 2)];
      P.slots = hand.concat(new Array(25).fill(null)); P.hand = [];
      G.table.push(meld(1, 'run', [T(1, 5), T(1, 6), T(1, 7)]));   // Mavi 8 işlek
      G.deck = []; for (let k = 0; k < 20; k++) G.deck.push(T(1, 8));
      for (const k of [1, 2, 3]) G.players[k].hand = [T(0, 1), T(0, 2), T(0, 3)];
    });
    G.cfg.humans = [true, false, false, false];
    const P = G.players[0];
    const s1 = GM.otoHamle();
    const at = P.discards[P.discards.length - 1];
    ok(at && at.c === 3 && at.n === 2 && !s1, 'süre doldu: çekilen işlek Mavi 8 değil en küçük taş (2) atıldı');
    const tekrar = () => { G.turn = 0; G.phase = 'draw'; return GM.otoHamle(); };
    tekrar(); G.turn = 0; ok(GM.sureSn(45) === 10, '2 kez dolunca süre 10 sn');
    tekrar(); G.turn = 0; ok(GM.sureSn(45) === 5, '3 kez dolunca süre 5 sn');
    const s4 = tekrar();
    ok(s4 && s4.atildi === 0 && P.kukla && P.bot, '4. kez dolunca masadan atıldı, kukla bot');
    ok(!G.players[0].discards.some(t => t.wild), 'okey hiç atılmadı');
  }
  console.log(hata ? hata + ' HATA' : 'BOT AKIL TESTLERİ SORUNSUZ'); process.exitCode = hata ? 1 : 0;
})();
