// Kendi Kahvehanen oyunları profildeki oyun/galibiyete sayılır; normal masaların hesabı değişmez.  node test/kahve_sayim.js
const assert = require('assert');
(async () => {
  const M = await import('../sunucu-canli/motor.mjs'); let n = 0;
  const hesap = (ozel, team, totals, koltuk = ['a', 'b', 'c', 'd']) => M.oyunSonu({ ozel, bahis: ozel ? 0 : 1000, salon: ozel ? 7 : 0, ayar: { team }, koltuk, isim: koltuk.map((x, i) => x || 'Bot' + i) },
    { totals, ever: [true, true, true, true], g: { cfg: { team, mode: 'katlamali', pen: {} }, hands: [], _gs: [] } }).oyuncular;
  const bak = (ad, x, y) => { assert.deepStrictEqual(x, y, ad); n++; console.log('  ✓ ' + ad); };
  const gal = o => o.map(x => x.galibiyet), oyn = o => o.map(x => x.oyun), cip = o => o.map(x => x.cip), xp = o => o.map(x => x.xp);
  let o = hesap(true, false, [50, 202, 300, 101]);
  bak('kahvehane tek: herkese 1 oyun', oyn(o), [1, 1, 1, 1]); bak('kahvehane tek: birinciye galibiyet', gal(o), [1, 0, 0, 0]); bak('kahvehanede çip yok', cip(o), [0, 0, 0, 0]); bak('kahvehanede DP aynı', xp(o), [50, 20, 20, 20]);
  bak('kahvehanede galibiyet serisi/çip görevi sayılmaz', o.map(x => [x.kazandi, x.artis.wins || 0, x.artis.won || 0]), [0, 1, 2, 3].map(() => [null, 0, 0]));
  bak('kahvehane eşli: iki eşe de galibiyet', gal(hesap(true, true, [50, 202, 101, 101])), [1, 0, 1, 0]);
  bak('kahvehane eşli berabere: galibiyet yok', gal(hesap(true, true, [100, 100, 100, 100])), [0, 0, 0, 0]);
  bak('kahvehane herkes eşit: galibiyet yok', gal(hesap(true, false, [202, 202, 202, 202])), [0, 0, 0, 0]);
  o = hesap(true, false, [202, 50, 300, 101], ['a', null, 'c', null]); bak('botlu masa: yalnız insanlar sayılır, bot kazanırsa galibiyet yok', [o.length, gal(o)], [2, [0, 0]]);
  // normal masalar: galibiyet = çipi artan (eski kural) — binlerce rastgele oyunda birebir
  let fark = 0; for (let k = 0; k < 20000; k++) { const T = [0, 1, 2, 3].map(() => Math.floor(Math.random() * 5) * 101), team = k % 2 === 0; for (const x of hesap(false, team, T)) if (x.oyun !== 1 || x.galibiyet !== (x.cip > 1000 ? 1 : 0)) fark++; }
  bak('normal masalar eskisiyle aynı (20.000 oyun)', fark, 0);
  console.log('HEPSİ TAMAM', n);
})().catch(e => { console.error('HATA', e.message); process.exit(1); });
