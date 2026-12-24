// Rakiplerin kapalı taşları ve deste karıştırılınca botun attığı taş değişiyor mu (değişmemeli)
globalThis.BOT_ENV = {}; globalThis.BOT_BUTCE = 1e9; const M = await import('./m/temkin.mjs'); let n = 0, ayni = 0; const son = Date.now() + 60000;
for (const k of ['toast', 'banner', 'sfx', 'ev', 'render', 'log', 'handStart', 'discarded', 'turn', 'gameEnd', 'handEnd']) M.H[k] = () => {};
const fotograf = []; let t = 5000;
while (Date.now() < son && n < 1500) { t++;
  M.setRng(M.mulberry(t * 7919 + 11)); Math.random = M.mulberry(t * 104729 + 5); M.H.wait = () => { const G = M.getG(), P = G.players[G.turn]; if (G.phase === 'discard' && P.opened && P.hand.length > 1 && fotograf.length < 40) fotograf.push(M.exportState()); return Promise.resolve(); };
  M.newGame({ mode: t % 2 ? 'katlamali' : 'klasik', hands: 1, team: false, speed: 'fast', hard: true, humans: [false, false, false, false], names: ['a', 'b', 'c', 'd'], pen: { rekor: true, okeyCal: true, herTas: true, yanAc: true, gosterge: true } }, { allBots: true });
  let s = 0; while (M.getG().phase !== 'over' && s++ < 60000) await new Promise(r => setImmediate(r));
  for (const f of fotograf.splice(0)) { const sor = j => { M.importState(j); const G = M.getG(); return M.botPickDiscard(G.players[G.turn]).id; }; let a; try { a = sor(f); } catch { continue; }
    const S = JSON.parse(f), havuz = [], i0 = S.turn; const r = M.mulberry(n + 77); S.players.forEach((p, i) => { if (i !== i0) havuz.push(...p.hand); }); havuz.push(...S.deck); for (let i = havuz.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [havuz[i], havuz[j]] = [havuz[j], havuz[i]]; }
    S.players.forEach((p, i) => { if (i !== i0) p.hand = havuz.splice(0, p.hand.length); }); S.deck = havuz; const b = sor(JSON.stringify(S)); n++; if (a === b) ayni++; }
  M.H.wait = () => Promise.resolve(); }
console.log('bakılan karar', n, 'aynı kalan', ayni); process.exit(0);
