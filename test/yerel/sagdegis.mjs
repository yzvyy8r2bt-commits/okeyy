// Sıra dolaşırken sağdaki oyuncunun kutusu: bende → küçük kutu, başkasında → eski büyük kutu + tam boy taş; attığı taş ve açılışı her adımda doğru mu
import { ac, kapat, oyunuYap, masaYap, M } from './h.mjs'; const bek = ms => new Promise(r => setTimeout(r, ms)); let H = 0; const ok = (b, ad, ek) => { if (b) console.log('  ✓', ad); else { H++; console.log('  HATA', ad, ek || ''); } };
const me = { id: 'ben', ad: 'ismail', cip: 485000, xp: 3650, oyun: 4, galibiyet: 1, isim_hakki: 1, kahvehane_hakki: 3, hediye_gun: null, hediye_seri: 2, oyun_sure: 1500, pt_got: 3, foto: null, online_test: true, hediye: null, seviye_odul: 9, koruma_odul: null };
const G = oyunuYap({ tohum: 21, adlar: ['ismail', 'taskiran', 'Demlik', 'Rüzgar'], cfg: { hands: 4 }, dur: g => g.turnNo > 5 && g.turn === 0 && g.phase === 'draw' });
let s = 5; const yap = () => { const m = masaYap(M.getG(), { bahis: 0, salon: 7, ozel: true, sn: 60 }); m.surum = m.bas.surum = ++s; return m; };
const oyna = () => { const i = M.getG().turn; M.setMe(i); const P = M.getG().players[i]; if (M.getG().phase === 'draw') M.hDraw('deck'); if (!P.opened) { M.hArrange('seri'); M.hOpen('seri', true); if (P.pend) M.hRegather(); } else { M.hArrange('seri'); M.hLay(); M.hProcessAll(); } const t = M.otoSec(M.handOf(P)); if (t) M.hDiscard(t.id); };
const p = await ac('i15', { bekle: 200, S: { me, masa: yap() } }); await bek(4000); p.S.canliKapali = true; let kucuk = 0, buyuk = 0;
for (let n = 0; n < 14; n++) {
  const g = M.getG(); if (g.phase === 'over') break; const P = g.players[1], y = await p.yazi(), sira = g.turn === 0, son = P.discards.slice(-1)[0];
  const dugme = /Seri Aç/.test(y), ad = (y.match(/taskiran/g) || []).length; const boy = await p.evaluate(() => { const e = [...document.querySelectorAll('div')].filter(d => d.childElementCount === 0 && d.textContent === 'taskiran')[0]; if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width)]; });
  const acik = P.opened ? new RegExp((P.openKind === 'seri' ? 'SERİ' : 'ÇİFT') + '\\s' + P.openVal) : /./;
  if (sira) kucuk++; else buyuk++;
  ok(dugme === sira && ad === 1 && boy && acik.test(y) && (P.opened || !sira || /Açmadı/.test(y)), `sıra ${g.players[g.turn].name}: ${sira ? 'küçük kutu' : 'büyük kutu'}, ad bir kez, açılış ${P.opened ? P.openKind + ' ' + P.openVal : 'yok'}, son taş ${son ? son.n : '-'}`, JSON.stringify({ dugme, sira, ad, boy }));
  await p.cek('sd_' + n); oyna(); p.S.masa = yap(); await bek(5200);
}
ok(kucuk > 1 && buyuk > 3, 'iki kutu da defalarca görüldü', [kucuk, buyuk].join()); ok(!p.hatalar.length, 'hata yok', p.hatalar.join()); await kapat(); console.log('HATA', H); process.exit(H ? 1 : 0);
