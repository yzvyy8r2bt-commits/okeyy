// Temel oyun (herkes bugünkü bot). Çift açan her koltuk için aynı dağıtım, yalnız o koltuk yeni politikayla tekrar oynanır.
globalThis.BOT_ENV = { F: 'temkin' }; globalThis.BOT_BUTCE = 1e9; const M = await import('./m/temkin.mjs'); import fs from 'fs';
const polS = JSON.parse(process.argv[2]), bas = +process.argv[3], sure = +process.argv[4] * 1000, son = Date.now() + sure, cik = process.argv[5];
for (const k of ['toast', 'banner', 'sfx', 'ev', 'render', 'log', 'handStart', 'discarded', 'turn', 'gameEnd', 'handEnd']) M.H[k] = () => {}; M.H.wait = () => Promise.resolve();
const HER = process.env.HER !== '0', MOD = process.env.MOD || 'katlamali';
async function el(tohum, kim, pol) {
  M.setRng(M.mulberry(tohum * 7919 + 11)); Math.random = M.mulberry(tohum * 104729 + 5);
  M.newGame({ mode: MOD, hands: 1, team: process.env.ESLI === '1', speed: 'fast', hard: true, humans: [false, false, false, false], names: ['a', 'b', 'c', 'd'], pen: { rekor: true, okeyCal: true, herTas: HER, yanAc: process.env.YAN !== '0', gosterge: tohum % 2 === 0 }, _deney: [0, 1, 2, 3].map(i => i === kim) }, { allBots: true });
  const G = M.getG(); let s = 0; while (G.phase !== 'over' && s++ < 60000) await new Promise(r => setImmediate(r));
  if (G.phase !== 'over' || !G.hands.length) return null; const h = G.hands[G.hands.length - 1];
  return G.players.map((p, i) => ({ puan: h.per[i].total, cift: p.openKind === 'cift', ac: p.opened, side: p.penLog.filter(e => e.k === 'side').reduce((a, e) => a + e.amt, 0), kac: p.penLog.filter(e => e.k === 'side').length }));
}
const Y = polS.map(() => []); let n = 0;
for (let t = bas; Date.now() < son; t += 2) {
  const a = await el(t, -1, null); if (!a) continue; n++;
  for (let i = 0; i < 4; i++) if (a[i].ac) for (let k = 0; k < polS.length; k++) { const b = await el(t, i, polS[k]); if (b) Y[k].push([b[i].puan - a[i].puan, b[i].side - a[i].side, a[i].side, b[i].side, a[i].kac, b[i].kac, a[i].puan, b[i].puan, a[i].cift ? 1 : 0]); }
}
fs.writeFileSync(cik, JSON.stringify({ n, polS, Y })); process.exit(0);
