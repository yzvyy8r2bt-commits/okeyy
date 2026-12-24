// işlek işareti: ıstakada işlek taşı olan bir an bulunur, ıstaka kırpılıp resmi alınır
import { ac, kapat, oyunuYap, masaYap, M } from './h.mjs'; import { createRequire } from 'node:module'; const E = createRequire(import.meta.url)('./engine_kopya.cjs'); const bek = ms => new Promise(r => setTimeout(r, ms));
const me = { id: 'ben', ad: 'ismail', cip: 485000, xp: 3650, oyun: 4, galibiyet: 1, isim_hakki: 1, kahvehane_hakki: 3, hediye_gun: null, hediye_seri: 2, oyun_sure: 1500, pt_got: 3, foto: null, online_test: true, hediye: {} };
let iyi = null;
for (let tohum = 1; tohum < 400 && !iyi; tohum++) {
  const G = oyunuYap({ tohum, adlar: ['ismail', 'Bot1', 'Bot2', 'Bot3'], cfg: { hands: 4 }, dur: g => { if (g.turnNo < 8 || g.turn !== 0 || g.phase !== 'discard' || g.players[0].opened) return false; const el = M.handOf(g.players[0]); return g.table.length > 3 && el.filter(t => !t.wild && E.isWrongDiscard(t, g.table)).length >= 2; } });
  const g = M.getG(); if (g.turn === 0 && g.phase === 'discard' && !g.players[0].opened && g.table.length > 3) { const el = M.handOf(g.players[0]); const n = el.filter(t => !t.wild && E.isWrongDiscard(t, g.table)); if (n.length >= 2) { M.setMe(0); M.hArrange('seri'); iyi = [tohum, n.map(t => t.n + '/' + t.c).join(' ')]; } }
}
console.log('tohum', iyi); const m = masaYap(M.getG(), { bahis: 0, salon: 7, ozel: true, sn: 40 });
const p = await ac('i15', { bekle: 200, dsf: 3, S: { me, masa: m } }); await bek(5200);
await p.screenshot({ path: process.argv[2] }); const y = await p.yazi(); console.log('hata', p.hatalar.length, 'kesik', /…/.test(y)); await kapat();
