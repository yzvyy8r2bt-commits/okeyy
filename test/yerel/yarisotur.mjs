// Oyun başlamadan (7 sn geri sayım) masadan kalkma: bot girmez, koltuk boşalır, herkesin çipi geri gelir; önce insan oturabilir, 9–10 sn kimse gelmezse bot. Gerçek SQL + "oyun" fonksiyonu.
import { execSync } from 'node:child_process'; import { sunucu, istemci } from './pgrest.mjs'; import { kenar } from './kenar.mjs';
const KOK = '/home/claude/hazir/'; let T = 0, H = 0; const ok = (ad, a, b = true) => { T++; const x = JSON.stringify(a), y = JSON.stringify(b); if (x === y) console.log('  ✓', ad); else { H++; console.log('  HATA', ad, '\n     gelen   ', x, '\n     beklenen', y); } };
execSync(KOK + 'test/yerel/yeniden.sh yarisotur 003 004 006', { stdio: 'ignore' }); const S = await sunucu('yarisotur', 56107), R = S.R, sor = async q => { const o = await R.q(q); return o === '' ? null : o; }, js = async q => JSON.parse(await sor(q) || 'null');
const [A, B, C] = [1, 2, 3].map(n => `${n}${n}${n}${n}${n}${n}${n}${n}-${n}${n}${n}${n}-${n}${n}${n}${n}-${n}${n}${n}${n}-${n}${n}${n}${n}${n}${n}${n}${n}${n}${n}${n}${n}`);
await R.q(`insert into auth.users(id, email) values ('${A}',null),('${B}',null),('${C}',null)`); await R.q(`insert into bot_oyuncu(ad,cip,lv) select 'lobi'||i, 50000, 9 from generate_series(1,30) i; insert into bot_oyuncu(ad,cip,lv) select 'fakir'||i, 10, 1 from generate_series(1,30) i; insert into ayarlar(ad,deger) values ('ws_url','ws://x') on conflict do nothing`);
const auth = { getClaims: async j => ({ data: { claims: { sub: j } } }), getUser: async j => ({ data: { user: { id: j } } }), admin: { getUserById: async id => ({ data: { user: { id, email: null } } }) } }; const db = istemci(R, auth), oyun = await kenar(KOK + 'supabase/functions/oyun/index.ts', { istemci: db });
let kay = 0; const ger = Date.now.bind(Date); Date.now = () => ger() + kay; const gf = globalThis.fetch; globalThis.fetch = (u, o) => /127\.0\.0\.1:1\//.test(String(u)) ? Promise.resolve(new Response('')) : gf(u, o);
for (const [u, ad] of [[A, 'ali'], [B, 'veli'], [C, 'can']]) { await oyun(u, { a: 'giris' }); await R.q(`update oyuncular set ad='${ad}', cip=50000, online_test=true where id='${u}'`); }
const cip = async u => +(await sor(`select cip from oyuncular where id='${u}'`)), hak = async u => +(await sor(`select kahvehane_hakki from oyuncular where id='${u}'`)), masaO = id => js(`select row_to_json(m) from masalar m where id=${id}`), gizli = id => js(`select durum from masa_gizli where masa=${id}`), gor = async id => +(await sor(`select count(*) from masa_gorunum where masa=${id}`));
const eskit = id => R.q(`alter table masalar disable trigger user; update masalar set guncelleme = now() - interval '10 seconds', son_tarih = case when son_tarih is null then null else now() - interval '1 second' end where id=${id}; alter table masalar enable trigger user`);   // gerçek saat ilerlemiş gibi
// Aynı anda: A "Masadan ayrıl", B son koltuğa otur. Hiçbir sırada kimse ne koltuğunu ne çipini kaybetmeli.
let bozuk = { kayipKoltuk: 0, kayipCip: 0, fazlaCip: 0, takilan: 0 }; const N = +(process.argv[2] || 60), ornek = [];
for (let n = 0; n < N; n++) {
  for (const u of [A, B]) await R.q(`update oyuncular set cip=50000 where id='${u}'`);
  const mm = await oyun(A, { a: 'masa_ac', salon: 1, bahis: 5000, ayar: { hands: 1 } }); if (!mm.ok) throw new Error(mm.msg);
  const dolu3 = n % 2; await R.q(`update masalar set isim = array['ali','lobi1',${dolu3 ? "'lobi2'" : 'null'},null] where id=${mm.masa}`); await eskit(mm.masa);
  const uyu = ms => new Promise(r => setTimeout(r, ms));
  const [a, b] = await Promise.all([uyu(Math.random() * 25).then(() => oyun(A, { a: 'kalk', masa: mm.masa })), uyu(Math.random() * 25).then(() => oyun(B, { a: 'otur', masa: mm.masa }))]);
  await uyu(30); const m = await masaO(mm.masa), g = await gizli(mm.masa), cA = await cip(A), cB = await cip(B), oturan = m ? m.koltuk : [];
  const hata = [];
  if (b.ok && !oturan.includes(B)) hata.push('kayipKoltuk');
  const orta = g ? 5000 : 0;
  if (!oturan.includes(A) && a.ok && cA < 50000 && !a.bot) hata.push('kayipCip');
  if (!oturan.includes(B) && cB < 50000) hata.push('kayipCip'); if (cA > 50000 || cB > 50000) hata.push('fazlaCip');
  if (m && m.durum === 'bekliyor' && g) hata.push('takilan');
  for (const h of hata) bozuk[h]++; if (hata.length && ornek.length < 4) ornek.push({ n, hata, a, b, m: m && [m.durum, m.koltuk, m.isim, m.son_tarih], g: !!g, cA, cB });
  await R.q(`delete from masa_gizli where masa=${mm.masa}`); await R.q(`delete from masalar where id=${mm.masa}`);
}
ok('kalkma ve oturma aynı anda: ' + N + ' deneme', bozuk, { kayipKoltuk: 0, kayipCip: 0, fazlaCip: 0, takilan: 0 }); for (const o of ornek) console.log(JSON.stringify(o));
// Oyun başlayacakken birinin çipi yetmiyor: o kalkar, kalanlar için masa beklemeye devam eder (bot gelir)
for (const u of [A, B]) await R.q(`update oyuncular set cip=50000 where id='${u}'`); const y = await oyun(A, { a: 'masa_ac', salon: 1, bahis: 5000, ayar: { hands: 1 } }); await oyun(B, { a: 'otur', masa: y.masa }); await R.q(`update oyuncular set cip=100 where id='${B}'`);
for (let i = 0; i < 4 && (await masaO(y.masa)).koltuk.includes(B); i++) { kay += 30000; await oyun(A, { a: 'sure', masa: y.masa }); } let ym = await masaO(y.masa); ok('çipi yetmeyen kalktı, kalanın çipi yerinde', [ym.koltuk.includes(B), ym.koltuk.includes(A), await cip(A)], [false, true, 50000]); ok('masanın bot saati yeniden kuruldu', !!ym.son_tarih, true);
for (let i = 0; i < 5 && (await masaO(y.masa)).durum === 'bekliyor'; i++) { kay += 30000; await oyun(A, { a: 'sure', masa: y.masa }); } ok('kalan oyuncu için oyun başladı', (await masaO(y.masa)).durum, 'oynaniyor');
// Kahvehane başlarken aynı anda 3 hak satın alınıyor: haklar kaybolmasın
let hakH = 0; for (let n = 0; n < 60; n++) { await R.q(`delete from masa_gizli; delete from masa_gorunum; delete from masalar; update oyuncular set kahvehane_hakki=3 where id='${A}'`); const o = await oyun(A, { a: 'masa_ac', salon: 7, bahis: 0, ayar: { hands: 1 } }); await Promise.all([oyun(A, { a: 'bot_ekle', masa: o.masa, kac: 3 }), new Promise(r => setTimeout(r, Math.random() * 30)).then(() => R.q(`update oyuncular set kahvehane_hakki = kahvehane_hakki + 3 where id='${A}'`))]); if (await hak(A) !== 5) hakH++; }
ok('hak satın alma ve masa kurma aynı anda: 60 deneme', hakH, 0);
// Botların hepsi vitrin masalarında: bekleyen gerçek oyuncuya oradan bot gelir, çipi yetmeyen gelmez
await R.q(`delete from masa_gizli; delete from masa_gorunum; delete from masalar; delete from bot_oyuncu where ad like 'fakir%'; update oyuncular set cip=50000 where id='${A}'; insert into masalar(salon,bahis,ayar,durum,koltuk,isim) select 1, 5000, '{"hands":1}', 'bekliyor', array[null,null,null,null]::uuid[], array['lobi'||(3*i-2),'lobi'||(3*i-1),'lobi'||(3*i),null] from generate_series(1,10) i`);
ok('boşta bot yok', +(await sor('select count(*) from bot_oyuncu b where not bot_masada(b.ad)')), 0); const w1 = await oyun(A, { a: 'masa_ac', salon: 1, bahis: 5000, ayar: { hands: 1 } }); for (let i = 0; i < 6 && (await masaO(w1.masa)).durum === 'bekliyor'; i++) { kay += 30000; await oyun(A, { a: 'sure', masa: w1.masa }); }
const wm = await masaO(w1.masa); ok('oyun yine de başladı', wm.durum, 'oynaniyor'); ok('gelen botlar vitrinden kalktı', +(await sor(`select count(*) from masalar, unnest(isim) i where durum='bekliyor' and i = any(array[${wm.isim.map(x => `'${x}'`).join(',')}])`)), 0);
console.log('TOPLAM', T, 'HATA', H); S.kapat(); process.exit(H ? 1 : 0);
