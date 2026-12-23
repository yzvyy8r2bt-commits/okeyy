// PRO botların oynadığı gerçek bir elden seçilmiş masa anı (mağaza görüntüsü için): tohum + tur, 1. koltuk oyuncuya verilir
import * as M from '/home/claude/hazir/sunucu-canli/motor.mjs';
export async function sahne(tohum, tur, adlar) {
  for (const k of ['toast', 'banner', 'sfx', 'ev', 'render', 'log', 'handStart', 'discarded', 'turn', 'gameEnd', 'handEnd']) M.H[k] = () => {}; M.H.wait = () => Promise.resolve(); globalThis.BOT_BUTCE = 40;
  let s = tohum * 7919; M.setRng(() => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; });
  M.newGame({ humans: [false, false, false, false], names: adlar, hands: 4, mode: 'katlamali', team: false, speed: 'fast', hard: false, pen: { rekor: true, okeyCal: true, herTas: true, yanAc: true, gosterge: true } });
  for (let n = 0; n < 120; n++) { const G = M.getG(); if (G.phase === 'over') break;
    if (G.turn === 0 && G.phase === 'draw' && G.turnNo >= tur) {
      const P = G.players[0]; P.human = true; P.bot = false; P.slots = Array(26).fill(null); P.hand.forEach((x, i) => { P.slots[i] = x; }); P.hand = []; G.cfg.humans = [true, false, false, false]; G.cfg.speed = 'normal';
      M.setMe(0); M.H.wait = () => new Promise(() => {}); const r = M.hDraw('deck'); M.hArrange('seri'); console.log('sahne', tohum, 'tur', G.turnNo, r && r.ok, 'per', G.table.length); return M.getG(); }
    await M.botTurn(G.turn); }
  throw new Error('sahne yok');
}
