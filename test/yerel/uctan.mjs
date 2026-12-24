// Uçtan uca: gerçek SQL (003+004) + "oyun" fonksiyonu + canlı sunucu birlikte
import { execSync, spawn } from 'node:child_process'; import fs from 'node:fs';
import { sunucu, istemci } from './pgrest.mjs'; import { kenar } from './kenar.mjs';
const KOK = '/home/claude/hazir/', P = 56101, bekle = ms => new Promise(r => setTimeout(r, ms));
let T = 0, H = 0; const ok = (ad, a, b = true) => { T++; const x = JSON.stringify(a), y = JSON.stringify(b); if (x === y) console.log('  ✓', ad); else { H++; console.log('  HATA', ad, '\n     gelen   ', x, '\n     beklenen', y); } };
execSync('/home/claude/vt/yeniden.sh uctan 003 004 006', { stdio: 'ignore' });
const S = await sunucu('uctan', P), R = S.R, sor = async q => { const o = await R.q(q); return o === '' ? null : o; };
const A = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222', C = '33333333-3333-3333-3333-333333333333';
await R.q(`insert into auth.users(id, email) values ('${A}',null),('${B}',null),('${C}','kisi@ornek.com')`);
await R.q(`insert into bot_oyuncu(ad,cip,lv) select 'bot'||i, 5000000, 9 from generate_series(1,30) i; insert into ayarlar(ad,deger) values ('ws_url','ws://x') on conflict do nothing`);
const silinen = [];
const auth = { getClaims: async j => ({ data: { claims: { sub: j } } }), getUser: async j => ({ data: { user: { id: j } } }), admin: { getUserById: async id => ({ data: { user: { id, email: id === C ? 'kisi@ornek.com' : null } } }), updateUserById: async () => ({ error: null }), deleteUser: async id => { silinen.push(id); await R.q(`delete from auth.users where id='${id}'`); return { error: null }; } } };
const db = istemci(R, auth), oyun = await kenar(KOK + 'supabase/functions/oyun/index.ts', { istemci: db });
let kay = 0; const ger = Date.now.bind(Date); Date.now = () => ger() + kay;   // fonksiyonun saati ileri alınabilir (bot beklemeleri)
const gercekFetch = globalThis.fetch; globalThis.fetch = (u, o) => /127\.0\.0\.1:1\//.test(String(u)) ? Promise.resolve(new Response('')) : gercekFetch(u, o);
console.log('A. yalnız yedek yol (fonksiyon) ile baştan sona oyun');
let g = await oyun(A, { a: 'giris' }); ok('hesap açıldı', g.oyuncu.cip, 50000);
async function masaDolu(uid, ayar = {}, bahis = 5000, salon = 1) {
  await R.q(`update oyuncular set cip = 50000 where id='${uid}'`);
  const m = await oyun(uid, { a: 'masa_ac', salon, bahis, ayar: { hands: 1, mode: 'katlamali', ...ayar } }); if (!m.ok) throw new Error(m.msg);
  for (let i = 0; i < 6 && (await sor(`select durum from masalar where id=${m.masa}`)) === 'bekliyor'; i++) { kay += 30000; await oyun(uid, { a: 'sure', masa: m.masa }); } return m;
}
const el = v => v.players.find(p => p.slots).slots.filter(Boolean);
async function yedekOyna(uid, masa) {   // çek, en büyük taşı at; bot sıraları süre ile ilerler
  for (let i = 0; i < 1500; i++) {
    const m = JSON.parse(await sor(`select row_to_json(m) from masalar m where id=${masa}`)); if (m.durum !== 'oynaniyor') return i;
    const d = JSON.parse(await sor(`select durum from masa_gizli where masa=${masa}`)), k = m.koltuk.indexOf(uid);
    if (d.phase === 'over' && !d.finished) { await oyun(uid, { a: 'hazir', masa }); kay += 12000; await oyun(uid, { a: 'sure', masa }); continue; }
    if (d.turn === k && !d.finished) {
      if (d.phase === 'draw') { await oyun(uid, { a: 'hamle', masa, ad: 'hDraw', args: [] }); continue; }
      const t = d.players[k].slots.filter(Boolean); let r; for (const x of t.sort((a, b) => b.n - a.n)) { r = await oyun(uid, { a: 'hamle', masa, ad: 'hDiscard', args: [x.id] }); if (r.ok && r.r.ok) break; }
      if (!r.r || !r.r.ok) { kay += 60000; await oyun(uid, { a: 'sure', masa }); }
    } else { kay += 3000; await oyun(uid, { a: 'sure', masa }); }
  } return -1;
}
let m = await masaDolu(A); ok('bahis düştü', +(await sor(`select cip from oyuncular where id='${A}'`)), 45000);
let r = await oyun(A, { a: 'sohbet', masa: m.masa, metin: 'selam amk' });
ok('sohbette küfür yıldızlı', (await sor(`select durum->'_ev'->-1->'args'->0->>'t' from masa_gizli where masa=${m.masa}`)), 'selam ***');
await R.q(`update oyuncular set cip = cip + 2100000 where id='${A}'`);
const kA = JSON.parse(await sor(`select array_to_json(koltuk) from masalar where id=${m.masa}`)).indexOf(A);
r = await oyun(A, { a: 'hediye_gonder', masa: m.masa, kime: kA, ad: 'Taç' }); ok('günlük hediye kendine', [r.ok, r.cip], [true, 2145000 - 25000]);
r = await oyun(A, { a: 'hediye_gonder', masa: m.masa, kime: (kA + 1) % 4, ad: 'Lüks Yat' }); ok('bota kalıcı', [r.ok, r.cip], [true, 1120000]);
r = await oyun(A, { a: 'hediye_gonder', masa: m.masa, kime: (kA + 1) % 4, ad: 'Çay' }); ok('kalıcının üstüne çay olmaz', r.msg, 'Bu oyuncunun üzerinde kalıcı hediye var. Sadece Kalıcı bölümünden hediye gönderebilirsin.');
r = await oyun(A, { a: 'hediye_gonder', masa: m.masa, kime: kA, ad: 'Çay' }); ok('günlüğün üstüne ucuz olmaz', r.msg, 'Oyuncunun üzerindeki hediyeden daha pahalı bir hediye seçmelisin.');
const adim = await yedekOyna(A, m.masa); console.log('   ', adim, 'adımda bitti');
const son = JSON.parse(await sor(`select row_to_json(x) from (select m.durum, m.sonuc, m.bahis, m.isim, o.cip, o.oyun, o.galibiyet, o.xp from masalar m, oyuncular o where m.id=${m.masa} and o.id='${A}') x`));
const pay = son.sonuc.odeme, ucret = Array.isArray(son.sonuc.ucret) ? son.sonuc.ucret.reduce((a, b) => a + b, 0) : son.sonuc.ucret;
ok('masa bitti', son.durum, 'bitti'); ok('ortadaki çip tam dağıtıldı', pay.reduce((a, b) => a + b, 0) + ucret, 20000);
ok('oyun sayıldı', [son.oyun, son.galibiyet], [1, pay[kA] > 5000 ? 1 : 0]);
const gorev = +(await sor(`select coalesce(sum(cip),0) from haberler where oyuncu='${A}'`));
console.log('    kazanç', pay[kA], 'seviye ödülü', gorev, 'çip', son.cip);
ok('bot çipleri değişti', +(await sor(`select count(*) from bot_oyuncu where oyun=1`)), 3);
m = await masaDolu(A); const hed = JSON.parse(await sor(`select durum->'_hediye' from masa_gizli where masa=${m.masa}`)), kA2 = JSON.parse(await sor(`select array_to_json(koltuk) from masalar where id=${m.masa}`)).indexOf(A);
ok('sonraki oyunda günlük hediye üstünde', hed[kA2], { p: 25000, ad: 'Taç', tur: 'gun' });
r = await oyun(A, { a: 'kalk', masa: m.masa });
console.log('B. yarım kalmış ödeme yedek yoldan tamamlanır');
m = await masaDolu(A); await R.q(`update masa_gizli set durum = durum || '{"finished":true,"phase":"over"}' where masa=${m.masa}`); await R.q(`update masalar set son_tarih = now() - interval '1 minute' where id=${m.masa}`);
await Promise.all([1, 2, 3].map(() => oyun(A, { a: 'sure', masa: m.masa }))); ok('bitti ve bir kez ödendi', [await sor(`select durum from masalar where id=${m.masa}`), +(await sor(`select oyun from oyuncular where id='${A}'`))], ['bitti', 2]);
console.log('C. hesap koruma hediyesi ve hesap silme');
await oyun(B, { a: 'giris' }); r = await oyun(C, { a: 'eposta_onay_bagla', orijinal: B }); ok('e-posta bağlandı, hediye yazısı', r.msg, 'Hesabın bu e-postaya bağlandı ve onaylandı. Hediyen: +10.000 çip!');
ok('çip geldi', +(await sor(`select cip from oyuncular where id='${B}'`)), 60000);
r = await oyun(B, { a: 'apple_iptal_var' }); ok('Apple anahtarı yokken kod istenmez', r.gerek, false);
r = await oyun(B, { a: 'hesap_sil', onay: 'SİL', apple_kod: 'x' }); ok('hesap silinir', [r.ok, await sor(`select count(*) from oyuncular where id='${B}'`)], [true, '0']);
console.log('TOPLAM', T, 'HATA', H); S.kapat(); process.exit(H ? 1 : 0);
