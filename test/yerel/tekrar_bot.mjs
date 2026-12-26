// "Aynı Masada Tekrar": botlar %65 kalır; çipi masa bahsine yetmeyen ya da başka masada oturan bot kalamaz, koltuğu boş kalır ve uygun biri gelir. Gerçek SQL + "oyun" fonksiyonu.
// Kullanım: KOK=/yol/okeyy/ node test/yerel/tekrar_bot.mjs [tur]
import { execSync } from 'node:child_process'; import { sunucu, istemci } from './pgrest.mjs'; import { kenar } from './kenar.mjs';
const KOK = process.env.KOK || '/home/claude/hazir/', N = +process.argv[2] || 300; let T = 0, H = 0;
const ok = (ad, a, b = true) => { T++; const x = JSON.stringify(a), y = JSON.stringify(b); if (x === y) console.log('  ✓', ad); else { H++; console.log('  HATA', ad, '\n     gelen   ', x, '\n     beklenen', y); } };
execSync('/home/claude/hazir/test/yerel/yeniden.sh tekrarbot 003 004 006', { stdio: 'ignore' });
const S = await sunucu('tekrarbot', 56107), R = S.R, js = async q => JSON.parse(await R.q(q));
const [A, B] = [1, 2].map(n => `${n}${n}${n}${n}${n}${n}${n}${n}-${n}${n}${n}${n}-${n}${n}${n}${n}-${n}${n}${n}${n}-${n}${n}${n}${n}${n}${n}${n}${n}${n}${n}${n}${n}`);
await R.q(`insert into auth.users(id, email) values ('${A}',null),('${B}',null)`);
await R.q(`delete from masalar; delete from bot_oyuncu; insert into bot_oyuncu(ad,cip,lv) values ('zengin',50000,9),('tam',5000,9),('fakir',4999,9),('sifir',0,9); insert into bot_oyuncu(ad,cip,lv) select 'yeni'||i, 60000, 9 from generate_series(1,12) i`);
const auth = { getClaims: async j => ({ data: { claims: { sub: j } } }), getUser: async j => ({ data: { user: { id: j } } }), admin: { getUserById: async id => ({ data: { user: { id, email: null } } }) } };
const db = istemci(R, auth), oyun = await kenar(KOK + 'supabase/functions/oyun/index.ts', { istemci: db });
let kay = 0; const ger = Date.now.bind(Date); Date.now = () => ger() + kay; const gf = globalThis.fetch; globalThis.fetch = (u, o) => /127\.0\.0\.1:1\//.test(String(u)) ? Promise.resolve(new Response('')) : gf(u, o);
for (const [u, ad] of [[A, 'ali'], [B, 'veli']]) { await oyun(u, { a: 'giris' }); await R.q(`update oyuncular set ad='${ad}', cip=50000, online_test=true where id='${u}'`); }
const biten = async (koltuk, isim, bahis = 5000) => +(await R.q(`insert into masalar(salon,bahis,ayar,durum,koltuk,isim) values (1,${bahis},'{"hands":1,"mode":"klasik"}','bitti',array[${koltuk.map(x => x ? `'${x}'` : 'null')}]::uuid[],array[${isim.map(x => `'${x}'`)}]) returning id`));
const masaO = id => js(`select row_to_json(m) from masalar m where id=${id}`);
console.log('1. ' + N + ' kez aynı masada tekrar'); const say = { zengin: 0, tam: 0, fakir: 0, sifir: 0 }; let kotu = 0;
for (let i = 0; i < N; i++) {
  const d = i % 2 ? 'fakir' : 'sifir', id = await biten([A, null, null, null], ['ali', 'zengin', d, 'tam']); const r = await oyun(A, { a: 'tekrar', masa: id }); if (!r.ok) { kotu++; continue; }
  const m = await masaO(r.masa); for (const a of m.isim) if (a && a in say) say[a]++;
  if (m.isim[0] !== 'ali' || m.koltuk[0] !== A || (m.isim[1] && m.isim[1] !== 'zengin') || (m.isim[3] && m.isim[3] !== 'tam') || !m.son_tarih) kotu++;
  await R.q(`delete from masalar where id in (${id}, ${r.masa})`);
}
console.log('    kalma sayısı', JSON.stringify(say)); ok('çipi yetmeyen bot hiç kalmadı', [say.fakir, say.sifir], [0, 0]); ok('çipi yeten (tam bahis kadar olan da) %65 dolayında kalıyor', [say.zengin / N, say.tam / N].every(x => x > 0.55 && x < 0.75)); ok('yerler ve süre doğru', kotu, 0);
console.log('2. boş kalan koltuğa çipi yeten biri gelir, oyun başlar'); let basladi = 0, yanlis = 0;
for (let i = 0; i < 12; i++) {
  await R.q(`update oyuncular set cip=50000 where id='${A}'`); const id = await biten([A, null, null, null], ['ali', 'fakir', 'sifir', 'fakir']), r = await oyun(A, { a: 'tekrar', masa: id }); let m = await masaO(r.masa);
  if (m.isim.filter(Boolean).length !== 1) yanlis++;
  for (let k = 0; k < 12 && m.durum === 'bekliyor'; k++) { await R.q(`alter table masalar disable trigger user; update masalar set son_tarih = now() - interval '1 second' where id=${r.masa}; alter table masalar enable trigger user`); kay += 1000; await oyun(A, { a: 'sure', masa: r.masa }); m = await masaO(r.masa); }
  if (m.durum === 'oynaniyor') basladi++; if (m.isim.some(x => x === 'fakir' || x === 'sifir')) yanlis++;
  await R.q(`delete from masa_gizli where masa=${r.masa}; delete from masa_gorunum where masa=${r.masa}; delete from masalar where id in (${id}, ${r.masa})`);
}
ok('12 masanın 12\'si başladı', basladi, 12); ok('çipi yetmeyen hiç oturmadı', yanlis, 0);
console.log('3. iki gerçek oyuncu, ikisi de basıyor'); { await R.q(`update oyuncular set cip=50000`); const id = await biten([A, null, B, null], ['ali', 'fakir', 'veli', 'sifir']); const [x, y] = await Promise.all([oyun(A, { a: 'tekrar', masa: id }), oyun(B, { a: 'tekrar', masa: id })]); const m = await masaO(x.masa);
  ok('aynı masada, eski yerlerinde', [x.ok && y.ok, x.masa === y.masa, m.koltuk[0] === A, m.koltuk[2] === B, m.isim[1], m.isim[3]], [true, true, true, true, null, null]); }
console.log('4. geç basılınca başka masaya oturmuş bot'); { let iki = 0, tam = 0; await R.q(`delete from masalar`);
  for (let i = 0; i < 60; i++) { const id = await biten([A, null, null, null], ['ali', 'zengin', 'yeni1', 'tam']), d = i % 2 ? 'bekliyor' : 'oynaniyor';
    const bas = +(await R.q(`insert into masalar(salon,bahis,ayar,durum,koltuk,isim) values (1,5000,'{"hands":1,"mode":"klasik"}','${d}',array[null,null,null,null]::uuid[],array['yeni5','zengin','yeni6',null]) returning id`));
    const r = await oyun(A, { a: 'tekrar', masa: id }), m = await masaO(r.masa); if (m.isim.includes('zengin')) iki++; if (m.isim[3] === 'tam') tam++; await R.q(`delete from masalar where id in (${id}, ${bas}, ${r.masa})`); }
  ok('başka masadaki bot hiç kalmadı', iki, 0); ok('boştaki bot yine %65 dolayında kalıyor', tam / 60 > 0.45 && tam / 60 < 0.85); }
console.log('TOPLAM', T, 'HATA', H); S.kapat(); process.exit(H ? 1 : 0);
