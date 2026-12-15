globalThis.BOT_ENV = { ILERI_SEYREK: 1 };   // ileri bakış her 8 turda bir (test hızı)
// Test robotu 2: 0 numaralı koltukta "insan" var; ekrandaki düğmelerin yaptığı her şeyi rastgele dener.
// Hata fırlatma, taş kaybolması, sıranın takılması gibi sorunları arar.
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
const { check } = require('./lib');
GM.H.wait = () => Promise.resolve();
const errs = [];
process.on('unhandledRejection', e => errs.push('HATA (bot): ' + (e && e.message) + '\n' + String(e && e.stack).split('\n').slice(1, 4).join('\n')));
const N = +process.argv[2] || 200, SEED = +process.argv[3] || 7;
const PENS = ['rekor', 'okeyCal', 'herTas', 'yanAc', 'gosterge'];
const fails = []; let acts = 0, hands = 0, humanOpen = 0, humanFin = 0;
let R = E.mulberry(1);
const pick = a => a[Math.floor(R() * a.length)];
function humanStep(G, log) {
  const P = G.players[0];
  const hand = () => P.slots.filter(Boolean);
  const call = (name, ...args) => { acts++; const r = GM[name](...args); log.push(name + '(' + JSON.stringify(args) + ')' + (r && r.ok === false ? '✗' + String(r.msg).slice(0, 70) : '')); return r; };
  if (G.phase === 'draw') { call('hDraw', R() < 0.25 ? 'side' : 'deck'); return; }
  // discard aşaması: birkaç rastgele hamle, sonra taş at
  if (R() < 0.6) {   // akıllı deneme: diz ve aç / indir / işle
    const k = P.opened ? (P.openKind === 'cift' ? 'cift' : 'seri') : pick(['seri', 'seri', 'cift']);
    call('hArrange', k);
    if (!P.opened) call('hOpen', k, false); else { call(k === 'cift' ? 'hProcessPairs' : 'hLay'); call('hProcessAll'); }
    const b = check(G); if (b) throw new Error('KONTROL: ' + b);
  }
  const n = Math.floor(R() * 5);
  for (let k = 0; k < n && G.phase === 'discard' && G.turn === 0; k++) {
    const x = R(), melds = G.table;
    if (x < 0.15) call('hArrange', pick(['seri', 'cift']));
    else if (x < 0.32) call('hOpen', pick(['seri', 'cift']), R() < 0.5);
    else if (x < 0.42) call('hLay');
    else if (x < 0.52) call('hProcessAll');
    else if (x < 0.64 && melds.length && hand().length) call('hProcess', [pick(hand()).id], pick(melds).id, pick(['lo', 'hi', undefined]));
    else if (x < 0.72 && melds.length && hand().length) { const m = pick(melds); call('hSwap', pick(hand()).id, m.id, Math.floor(R() * m.items.length)); }
    else if (x < 0.78 && hand().length > 1) call('hProcessPairs', [pick(hand()).id, pick(hand()).id]);
    else if (x < 0.84) call('hRegather');
    else if (x < 0.88) call('hReturnSide');
    else call('hMove', Math.floor(R() * 30), Math.floor(R() * 30));
    const b = check(G); if (b) throw new Error('KONTROL: ' + b);
  }
  if (G.phase === 'discard' && G.turn === 0) {
    for (let tries = 0; tries < 6 && G.turn === 0 && G.phase === 'discard'; tries++) {
      if (P.sideTile && !P.sideUsed && R() < 0.7) call('hReturnSide');
      const h = hand(); if (!h.length) break;
      call('hDiscard', pick(h).id);
    }
    if (G.turn === 0 && G.phase !== 'over') {   // hâlâ atamadıysa yan taşı bırakıp kesin at
      if (G.phase === 'discard' && P.sideTile && !P.sideUsed) call('hReturnSide');
      if (G.phase === 'draw') call('hDraw', 'deck');
      const h = hand(); if (h.length) call('hDiscard', h[0].id);
    }
  }
}
async function playGame(k) {
  const cfg = { mode: k % 2 ? 'katlamali' : 'klasik', team: k % 3 === 0, hands: [1, 2, 4][k % 3], hard: k % 5 === 0,
    pen: Object.fromEntries(PENS.map((p, j) => [p, ((k >> j) & 1) === 0])) };
  E.setRng(E.mulberry(SEED * 7919 + k)); R = E.mulberry(SEED * 31 + k);
  const G = GM.newGame(cfg);
  const ctx = () => `oyun ${k} el ${G.handNo + 1} tur ${G.turnNo} ${JSON.stringify(cfg)}`;
  let bad = null; GM.H.turn = () => { if (!bad) { const b = check(G); if (b) bad = b; } };
  for (let h = 0; h < 20 && !G.finished; h++) {
    let spins = 0; const log = [];
    while (G.phase !== 'over') {
      await new Promise(r => setImmediate(r));
      if (++spins > 40000) { fails.push('el bitmedi (takıldı) · ' + ctx() + ' · sıra ' + G.turn + ' ' + G.phase + '\n   son: ' + log.slice(-6).join(' ')); return; }
      if (bad) { fails.push(bad + ' · ' + ctx() + '\n   son: ' + log.slice(-6).join(' ')); return; }
      if (errs.length) { fails.push(errs.shift() + ' · ' + ctx()); return; }
      if (G.turn === 0 && G.phase !== 'over') {
        const t0 = G.turnNo, ph0 = G.phase;
        try { humanStep(G, log); } catch (e) { fails.push((e.message.startsWith('KONTROL') ? e.message : 'HATA: ' + e.message + '\n' + e.stack.split('\n').slice(1, 4).join('\n')) + ' · ' + ctx() + '\n   son: ' + log.slice(-6).join(' ')); return; }
        if (ph0 === 'discard' && G.turn === 0 && G.turnNo === t0 && G.phase === 'discard') { fails.push('insan sırası bitmiyor · ' + ctx() + '\n   son: ' + log.slice(-8).join(' ')); return; }
      }
    }
    const b = check(G); if (b) { fails.push(b + ' (el sonu) · ' + ctx()); return; }
    hands++; if (G.players[0].opened) humanOpen++;
    const last = G.hands[G.hands.length - 1]; if (last && last.winner === 0) humanFin++;
    GM.nextHand();
  }
}
(async () => {
  for (let k = 0; k < N; k++) await playGame(k);
  console.log(`${N} oyun, ${hands} el, insan ${acts} hamle denedi · insanın açtığı el ${humanOpen}, bitirdiği ${humanFin}`);
  const uniq = [...new Set(fails.map(f => f.split(' · ')[0]))];
  console.log(fails.length ? `SORUN: ${fails.length} (${uniq.length} çeşit)` : 'SORUN YOK');
  uniq.slice(0, 12).forEach(u => console.log(' - ' + fails.find(f => f.startsWith(u))));
  process.exitCode = fails.length ? 1 : 0;
})();
