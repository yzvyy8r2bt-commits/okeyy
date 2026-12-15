globalThis.BOT_ENV = { ILERI_SEYREK: 1 };   // ileri bakış her 8 turda bir (test hızı)
// Test robotu 3 (sunucu provası): 4 koltukta da "insan" var. Her hamleden önce oyun durumu JSON'a çevrilip
// geri yüklenir (sunucuda her istek böyle olacak). Taş kaybı, takılma, hata arar.
const E = require('../mobil/src/engine');
const GM = require('../mobil/src/game');
const { check } = require('./lib');
GM.H.wait = () => Promise.resolve();
const N = +process.argv[2] || 150, SEED = +process.argv[3] || 11;
const PENS = ['rekor', 'okeyCal', 'herTas', 'yanAc', 'gosterge'];
const fails = []; let acts = 0, hands = 0, opens = 0, fins = 0;
let R = E.mulberry(1);
const pick = a => a[Math.floor(R() * a.length)];
const G = () => GM.getG();
function step(seat, log) {
  const P = () => G().players[seat];
  const hand = () => P().slots.filter(Boolean);
  const call = (name, ...args) => {
    acts++;
    GM.importState(GM.exportState()); GM.setMe(seat);
    const r = GM[name](...args);
    log.push(seat + ':' + name + '(' + JSON.stringify(args) + ')' + (r && r.ok === false ? '✗' + String(r.msg).slice(0, 60) : ''));
    const b = check(G()); if (b) throw new Error('KONTROL: ' + b);
    return r;
  };
  if (G().phase === 'draw') { call('hDraw', R() < 0.25 ? 'side' : 'deck'); return; }
  if (R() < 0.6) {
    const k = P().opened ? (P().openKind === 'cift' ? 'cift' : 'seri') : pick(['seri', 'seri', 'cift']);
    call('hArrange', k);
    if (!P().opened) call('hOpen', k, false); else { call(k === 'cift' ? 'hProcessPairs' : 'hLay'); call('hProcessAll'); }
  }
  const n = Math.floor(R() * 5);
  for (let k = 0; k < n && G().phase === 'discard' && G().turn === seat; k++) {
    const x = R(), melds = G().table;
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
  }
  for (let tries = 0; tries < 6 && G().turn === seat && G().phase === 'discard'; tries++) {
    if (P().sideTile && !P().sideUsed && R() < 0.7) call('hReturnSide');
    const h = hand(); if (!h.length) break;
    call('hDiscard', pick(h).id);
  }
  if (G().turn === seat && G().phase !== 'over') {
    if (G().phase === 'discard' && P().sideTile && !P().sideUsed) call('hReturnSide');
    if (G().phase === 'draw') call('hDraw', 'deck');
    const h = hand(); if (h.length && G().phase === 'discard') call('hDiscard', h[0].id);
  }
}
function playGame(k) {
  const cfg = { humans: [true, true, true, true], names: ['Ali', 'Veli', 'Can', 'Cem'], mode: k % 2 ? 'katlamali' : 'klasik', team: k % 3 === 0, hands: [1, 2, 4][k % 3], hard: k % 5 === 0,
    pen: Object.fromEntries(PENS.map((p, j) => [p, ((k >> j) & 1) === 0])) };
  E.setRng(E.mulberry(SEED * 7919 + k)); R = E.mulberry(SEED * 31 + k);
  GM.newGame(cfg);
  const ctx = () => `oyun ${k} el ${G().handNo + 1} tur ${G().turnNo} ${JSON.stringify(cfg)}`;
  for (let h = 0; h < 20 && !G().finished; h++) {
    let spins = 0; const log = [];
    while (G().phase !== 'over') {
      if (++spins > 3000) { fails.push('el bitmedi (takıldı) · ' + ctx() + '\n   son: ' + log.slice(-6).join(' ')); return; }
      const seat = G().turn, t0 = G().turnNo, ph0 = G().phase;
      try { step(seat, log); } catch (e) { fails.push((e.message.startsWith('KONTROL') ? e.message : 'HATA: ' + e.message + '\n' + e.stack.split('\n').slice(1, 4).join('\n')) + ' · ' + ctx() + '\n   son: ' + log.slice(-6).join(' ')); return; }
      if (ph0 === 'discard' && G().phase === 'discard' && G().turn === seat && G().turnNo === t0) { fails.push('sıra bitmiyor · ' + ctx() + '\n   son: ' + log.slice(-8).join(' ')); return; }
    }
    hands++; opens += G().players.filter(p => p.opened).length;
    const last = G().hands[G().hands.length - 1]; if (last && last.winner >= 0) fins++;
    GM.importState(GM.exportState()); GM.nextHand();
  }
}
for (let k = 0; k < N; k++) playGame(k);
console.log(`${N} oyun, ${hands} el, ${acts} hamle (her hamlede kaydet/yükle) · açılan el ${opens}, biten el ${fins}`);
const uniq = [...new Set(fails.map(f => f.split(' · ')[0]))];
console.log(fails.length ? `SORUN: ${fails.length} (${uniq.length} çeşit)` : 'SORUN YOK');
uniq.slice(0, 12).forEach(u => console.log(' - ' + fails.find(f => f.startsWith(u))));
process.exitCode = fails.length ? 1 : 0;
