// satin-al fonksiyonu: doğru işlemi çağırıyor mu, hata olunca telefon yeniden deneyebiliyor mu (imza kontrolü yerine sahte makbuz)
import fs from 'node:fs'; import { createRequire } from 'node:module'; const require = createRequire(import.meta.url); const esb = require('/opt/npm-tools/node_modules/esbuild');
let src = fs.readFileSync('/home/claude/hazir/supabase/functions/satin-al/index.ts', 'utf8');
src = src.replace(/import .* from 'npm:[^']+';\n/g, '').replace("x509.cryptoProvider.set(crypto);", '').replace("await appleDogrula(String(b.token || ''))", 'JSON.parse(b.token)');
const js = esb.transformSync(src, { loader: 'ts', target: 'es2022' }).code; let isle = null, R = null, uid = 'u1';
const db = { auth: { getUser: async j => (j === 'iyi' ? { data: { user: { id: uid } } } : { data: null }) }, rpc: async (ad, p) => { R = { ad, p }; return isle(p); }, from: () => { throw new Error('tabloya doğrudan yazılmamalı'); } };
new Function('createClient', 'x509', 'Deno', js)(() => db, {}, { env: { get: () => 'x' }, serve: f => { globalThis.F = f; } });
const iste = async (b, jwt) => (await globalThis.F(new Request('http://x', { method: 'POST', headers: jwt ? { Authorization: 'Bearer ' + jwt } : {}, body: JSON.stringify({ cihaz: 'tel1', platform: 'ios', token: JSON.stringify({ id: 'ios:1', urun: b.urun || 'cip_50bin', ortam: 'Sandbox' }), ...b }) }))).json();
let h = 0; const ok = (c, m, x) => { console.log((c ? '  ✓ ' : '  HATA ') + m, c ? '' : JSON.stringify(x)); if (!c) h++; };
isle = async p => ({ data: { ok: true, cip: p.p_cip, hesap: true, bakiye: 51000 }, error: null }); let r = await iste({ online: true }, 'iyi'); ok(r.ok && R.ad === 'satin_al_isle' && R.p.p_cip === 50000 && R.p.p_uid === 'u1' && R.p.p_online === true, 'normal alım', [r, R]);
r = await iste({ online: true }, 'kotu'); ok(!r.ok && /tekrar/.test(r.msg), 'hesap tanınmazsa çip verilmez, telefon yeniden dener', r);
isle = async () => ({ data: null, error: { message: 'timeout' } }); r = await iste({ online: true }, 'iyi'); ok(!r.ok && /tekrar denenecek/.test(r.msg), 'veritabanı takılırsa "tekrar denenecek"', r);
isle = async p => ({ data: { ok: true }, error: null }); r = await iste({ hediye_kime: '11111111-1111-1111-1111-111111111111', online: true }, 'iyi'); ok(R.p.p_kime && !R.p.p_bot, 'arkadaşa hediye'); r = await iste({ hediye_bot: 'taskiran', online: true }, 'iyi'); ok(!R.p.p_kime && !R.p.p_bot && r.ok, 'eski sürümden bota hediye: çip alanın kendi hesabına (47)'); r = await iste({ urun: 'yok' }, 'iyi'); ok(!r.ok, 'bilinmeyen ürün reddedilir'); r = await iste({ urun: 'isim_karti', hediye_kime: '11111111-1111-1111-1111-111111111111' }, 'iyi'); ok(!R.p.p_kime, 'isim kartı hediye edilmez');
console.log(h ? 'SORUN ' + h : 'SATIN ALMA TESTİ SORUNSUZ'); process.exit(h ? 1 : 0);
