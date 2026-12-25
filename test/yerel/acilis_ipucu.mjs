// bütün ipuçları bütün boylarda: kart taşıyor mu, taşların/çubuğun üstüne biniyor mu
import { ac, kapat, BOY } from './h2.mjs';
for (const boy of (process.argv[2] || 'i15,se,and_kucuk,tablet').split(',')) for (let i = 0; i < 6; i++) {
  const p = await ac(boy, { acilis: true, init: `Math.random = () => ${(i + 0.5) / 6};` }); await p.waitForTimeout(500);
  const o = await p.evaluate(() => { const t = [...document.querySelectorAll('div')].filter(d => d.children.length === 0 && d.innerText && d.innerText.length > 60).pop(); const kart = t.parentElement.getBoundingClientRect(), y = t.getBoundingClientRect(); const c = [...document.querySelectorAll('div')].filter(d => d.children.length === 0 && d.innerText === 'Yükleniyor').pop().getBoundingClientRect(); return { n: t.innerText.length, sol: kart.left | 0, sag: kart.right | 0, ust: kart.top | 0, alt: kart.bottom | 0, yaziAlt: y.bottom | 0, kesik: t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1, cubukUst: c.top | 0, W: innerWidth, H: innerHeight }; });
  console.log(boy, 'ipucu', i + 1, o.n + ' harf', 'kart', o.sol + '-' + o.sag, o.ust + '-' + o.alt, 'ekran', o.W + 'x' + o.H, o.kesik ? 'KESİK' : '', o.sag > o.W || o.alt > o.cubukUst - 20 ? 'TAŞIYOR' : 'tamam');
  if (i === 5 || i === 0) await p.cek('ipucu_' + boy + '_' + (i + 1)); await p.context().close();
}
await kapat();
