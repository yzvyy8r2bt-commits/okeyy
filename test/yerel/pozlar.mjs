// altı pozun hepsi oyundaki yerinde (her birinde rastgele sayı sabitlenir)
import { ac, kapat, oyunuYap, masaYap } from './h.mjs'; const bek = ms => new Promise(r => setTimeout(r, ms)); let H = 0;
const me = { id: 'ben', ad: 'ismail', cip: 485000, xp: 3650, oyun: 4, galibiyet: 1, isim_hakki: 1, kahvehane_hakki: 3, hediye_gun: null, hediye_seri: 2, oyun_sure: 1500, pt_got: 3, foto: null, online_test: true, hediye: null, seviye_odul: 9, koruma_odul: null };
let G; for (let t = 3; t < 200; t++) { G = oyunuYap({ tohum: t, adlar: ['ismail', 'Bot1', 'hakan', 'Bot2'], cfg: { hands: 4, hard: true }, dur: () => true }); if (G.starter === 0) break; }
const gor = new Map(), BOYLAR = ['i15', 'and_kucuk', 'se', 'i16pm', 'and_uzun', 'tablet'];
for (let k = 0; k < 26 && gor.size < 6; k++) { const boy = BOYLAR[gor.size % 6]; const p = await ac(boy, { bekle: 200, S: { me, masa: masaYap(G, { bahis: 0, salon: 7, ozel: true, sn: 44 }) } });
  await bek(3300); const src = await p.evaluate(() => [...document.querySelectorAll('img')].map(i => i.src).filter(s => /amca/.test(s)).map(s => s.replace(/.*amca\/|\..*/g, ''))); if (src[0] && !gor.has(src[0])) { gor.set(src[0], boy); await p.screenshot({ path: `/home/claude/denet/poz_${gor.size - 1}.jpg`, type: 'jpeg', quality: 85 }); } if (p.hatalar.length) { H++; console.log('HATA', p.hatalar.join()); } await p.context().close(); }
console.log('görülen poz', gor.size, [...gor].map(x => x.join(':')).join(' '), 'HATA', H); await kapat(); process.exit(0);
