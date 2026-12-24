// Parmak denemesi: taşı farklı yerlerinden tut / hedefin farklı yerlerine bırak; oyun ne anlıyor?
import { ac, kapat, oyunuYap, masaYap, sayac, M } from '/home/claude/hazir/test/yerel/h.mjs';
import { createRequire } from 'node:module'; const E = createRequire(import.meta.url)('/home/claude/hazir/mobil/src/engine.js');
const T = sayac(), ok = T.ok; const boylar = (process.argv[2] || 'i15').split(',');
const T_ = (id, c, n, x = {}) => ({ id, c, n, fake: false, wild: false, ...x });
async function surukle(p, x, y, X, Y) { await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(60); for (let k = 1; k <= 8; k++) { await p.mouse.move(x + (X - x) * k / 8, y + (Y - y) * k / 8); await p.waitForTimeout(10); } await p.mouse.up(); await p.waitForTimeout(140); }
for (const boy of boylar) { console.log('== ' + boy);
  // masa: eli açık oyuncu, elinde 4'lü seri + artıklar
  const G = oyunuYap({ tohum: 5, dur: g => g.turn === 0 && g.phase === 'discard' && g.turnNo > 4, cfg: { mode: 'klasik', hands: 1 } });
  const P = G.players[0]; const S0 = new Array(30).fill(null); [T_(201, 0, 4), T_(202, 0, 5), T_(203, 0, 6), T_(204, 0, 7)].forEach((t, k) => { S0[2 + k] = t; }); [T_(210, 1, 9), T_(211, 2, 12), T_(212, 3, 2)].forEach((t, k) => { S0[17 + 2 * k] = t; });
  P.slots = S0; P.hand = undefined; P.sideTile = null; P.pend = null; G.okey = { c: 1, n: 13 }; G.gosterge = T_(300, 1, 12); G.table = [];
  const S = { masa: null }; const istek = []; S.yanit = (ad, b) => { if (/f:oyun/.test(ad) && b.a === 'hamle') { istek.push([b.ad, b.args]); S.masa.bas.surum = ++S.masa.surum; return { ok: true, r: { ok: true }, gorunum: JSON.parse(JSON.stringify(S.masa.gorunum)), surum: S.masa.surum }; } return null; }; S.masa = masaYap(G, { sn: 600 });
  const p = await ac(boy, { S, bekle: 2500 }); await p.waitForTimeout(6500); await p.cek('parmak_' + boy);
  const canli = () => (p.S.canliIs || []).filter(o => o.t === 'hamle').map(o => [o.ad, o.args]); const hepsi = () => istek.concat(canli());
  const yer = async id => p.evaluate(id => { const g = window.__R.GM.getG(), k = g.players[0].slots.findIndex(t => t && t.id === id); return k; }, id);
  // ıstakadaki taşın ekrandaki kutusu: sayı yazısından bul
  const kutu = async (n, renk) => p.evaluate(([n, renk]) => { const H = innerHeight; for (const d of document.querySelectorAll('div')) { if (d.children.length === 0 && d.textContent === String(n)) { const r = d.getBoundingClientRect(); if (r.top > H * 0.7 && getComputedStyle(d).color === renk) { let e = d; for (let k = 0; k < 6 && e.parentElement; k++) { e = e.parentElement; const q = e.getBoundingClientRect(); if (q.height > r.height * 0.9 && q.width > 10 && q.width < 140 && q.height > q.width * 0.8 && q.height < q.width * 1.7 && q.height > 30) return { x: q.x, y: q.y, w: q.width, h: q.height }; } } } } return null; }, [n, renk]);
  const KIR = 'rgb(210, 35, 43)', k7 = await kutu(7, KIR), k5 = await kutu(5, KIR); console.log('kutu 7', JSON.stringify(k7));
  const W = await p.evaluate(() => [innerWidth, innerHeight]); const at = await p.evaluate(() => { const u = Math.min(innerHeight / 100, innerWidth / 188); return { x: innerWidth - 1.6 * u - 8.75 * u, y: innerHeight - 1.4 * u - 30.2 * u - 6.5 * u }; }); console.log('at', JSON.stringify(at));
  for (const [ad, k] of [['perin SON taşı (7)', k7], ['perin ORTA taşı (5)', k5]]) { let iyi = 0; const har = []; for (const fy of [0.15, 0.3, 0.45, 0.6, 0.8]) { let s = ''; for (const fx of [0.15, 0.35, 0.5, 0.6, 0.75, 0.9]) { const o = hepsi().length; await surukle(p, k.x + k.w * fx, k.y + k.h * fy, at.x, at.y); await p.waitForTimeout(420); const y = hepsi().slice(o); const oldu = y.some(([a]) => a === 'hDiscard'); s += oldu ? ' ✓' : ' ✗'; if (oldu) iyi++; } har.push(s); }
    console.log('  ' + ad + ' → AT: 30 dokunuş noktasından ' + iyi + ' tanesi atıldı'); har.forEach(x => console.log('     ' + x)); }
  // köşeden tutunca per topluca taşınır (özellik duruyor mu)
  { const yuv = () => p.evaluate(() => window.__R.GM.getG().players[0].slots.map(t => (t ? t.id : 0))); const k = await kutu(7, KIR); const once = await yuv(); await surukle(p, k.x + k.w * 0.85, k.y + k.h * 0.15, k.x + k.w * 4.9, k.y + k.h * 0.15); await p.waitForTimeout(500); const y = await yuv(), i0 = y.indexOf(201); ok(i0 !== once.indexOf(201) && [201, 202, 203, 204].every((id, q) => y[i0 + q] === id), 'köşeden tutunca per topluca taşındı', [once.indexOf(201), i0, y.slice(0, 15)]); }
  ok(!p.hatalar.length, 'hata yok', p.hatalar); await p.context().close(); }
await kapat(); process.exit(0);
