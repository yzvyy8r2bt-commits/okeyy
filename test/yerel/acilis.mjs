// açılış ekranı: film oynuyor mu, yazılar sığıyor mu, ne kadar sürüyor, dokununca geçiyor mu, film yoksa resim çıkıyor mu
import { ac, kapat, BOY } from './h2.mjs';
const boylar = (process.argv[2] || 'i15').split(','), kip = process.argv[3] || 'film';
for (const boy of boylar) {
  const t0 = {}; const p = await ac(boy, { acilis: true, once: async pg => {
    if (kip === 'yok') await pg.route(/film\.[0-9a-f]+\.mp4/, r => r.abort());
    pg.on('console', m => { if (m.type() === 'error') (pg.kons = pg.kons || []).push(m.text().slice(0, 160)); }); } });
  const b = Date.now(); const oku = () => p.evaluate(() => { const v = document.querySelector('video'); return { film: v ? { t: +v.currentTime.toFixed(2), durdu: v.paused, ses: v.muted, op: getComputedStyle(v.closest('div') || v).opacity, w: v.clientWidth, h: v.clientHeight } : null, yaz: document.body.innerText.slice(0, 60).replace(/\n/g, ' ') }; });
  let ilk = null; for (let i = 0; i < 40; i++) { const o = await oku(); if (o.film && o.film.t > 0) { ilk = Date.now() - b; break; } if (!/İPUCU/.test(o.yaz) && i > 5) break; await p.waitForTimeout(50); }
  const cek = async (ad, ms) => { const k = ms - (Date.now() - b); if (k > 0) await p.waitForTimeout(k); const o = await oku(); await p.cek('acilis_' + boy + '_' + kip + '_' + ad); return o; };
  console.log(boy, kip, 'film ilk oynadığı an', ilk, 'ms |', JSON.stringify(await cek('a', (ilk || 0) + 900)));
  if (kip === 'dokun') { await p.mouse.click(BOY[boy][0] * 0.3, BOY[boy][1] * 0.3); await p.waitForTimeout(250); }
  let bitis = null; for (let i = 0; i < 200; i++) { const o = await oku(); if (!/İPUCU/.test(o.yaz)) { bitis = Date.now() - b; break; } await p.waitForTimeout(50); }
  await p.waitForTimeout(500); await p.cek('acilis_' + boy + '_' + kip + '_son'); const s = await oku();
  console.log('   açılış bitti', bitis, 'ms | sonra:', s.yaz.slice(0, 50), '| video kaldı mı', !!s.film, '| sayaç', await p.evaluate(() => localStorage.getItem('acilis_film_v1')), '| hata', p.hatalar.length, (p.hatalar[0] || ''), (p.kons || []).filter(x => !/404|WebSocket|Failed to load/.test(x)).slice(0, 2));
  await p.context().close();
}
await kapat();
