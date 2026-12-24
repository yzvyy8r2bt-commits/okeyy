// Bot sürümü ne kadar yüksek taş atıyor, attığından ne kadar ceza yiyor (her taş cezalı, katlamalı)
globalThis.BOT_ENV = {}; globalThis.BOT_BUTCE = 1e9; const M = await import(process.argv[2]); const sure = +process.argv[3] * 1000, son = Date.now() + sure;
for (const k of ['toast', 'banner', 'sfx', 'ev', 'render', 'log', 'handStart', 'discarded', 'turn', 'gameEnd', 'handEnd']) M.H[k] = () => {}; M.H.wait = () => Promise.resolve();
const POL = process.argv[4] ? JSON.parse(process.argv[4]) : null; const T = {}; const top = { n: 0, puan: 0, side: 0 };
for (let t = 1; Date.now() < son; t++) {
  M.setRng(M.mulberry(t * 7919 + 11)); Math.random = M.mulberry(t * 104729 + 5); let G, bek = null;
  const say = P => P.penLog.filter(e => e.k === 'side').reduce((a, e) => a + e.amt, 0);
  const deg = () => { if (!bek) return; const x = T[bek.d] || (T[bek.d] = { n: 0, top: 0, y8: 0, y10: 0, ceza: 0, cezaY: 0, puan: 0 }), a = say(bek.P) - bek.pen; x.n++; x.top += bek.t.n; if (bek.t.n >= 8) x.y8++; if (bek.t.n >= 10) x.y10++; if (a > 0) { x.ceza++; x.puan += a; if (bek.t.n >= 8) x.cezaY++; } bek = null; };
  M.H.turn = tt => { deg(); G = M.getG(); const P = G.players[(tt + 3) % 4], tl = P.discards[P.discards.length - 1]; if (!tl || tl.wild) return; bek = { P, t: tl, pen: say(P), d: (P.opened ? P.openKind : 'kapali') + (G.players[tt].opened ? ' / sağdaki açık' : ' / sağdaki kapalı') }; };
  M.newGame({ mode: 'katlamali', hands: 1, team: false, speed: 'fast', hard: true, humans: [false, false, false, false], names: ['a', 'b', 'c', 'd'], pen: { rekor: true, okeyCal: true, herTas: true, yanAc: true, gosterge: t % 2 === 0 }, _pol: POL ? [POL, POL, POL, POL] : null }, { allBots: true });
  G = M.getG(); let s = 0; while (G.phase !== 'over' && s++ < 60000) await new Promise(r => setImmediate(r)); deg(); if (G.phase !== 'over' || !G.hands.length) continue; top.n++; G.players.forEach((p, i) => { top.puan += G.hands[G.hands.length - 1].per[i].total; top.side += say(p); });
}
console.log(process.argv[2], process.argv[4] || '', 'el', top.n, 'el başı ceza', (top.side / top.n / 4).toFixed(1), 'puan', (top.puan / top.n / 4).toFixed(1));
for (const k of Object.keys(T).sort()) { const x = T[k]; console.log('  ', k.padEnd(26), 'atış', String(x.n).padStart(5), 'ort. sayı', (x.top / x.n).toFixed(1), '8+ %' + (100 * x.y8 / x.n).toFixed(0), '10+ %' + (100 * x.y10 / x.n).toFixed(0), 'cezalı %' + (100 * x.ceza / x.n).toFixed(1), 'atış başı ceza', (x.puan / x.n).toFixed(1)); }
process.exit(0);
