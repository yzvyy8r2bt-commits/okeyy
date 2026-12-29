// Misafir dönüş anahtarı: gerçek net.js, sahte sunucuyla. Oyunu silip yükleyen misafir kendi hesabına döner; kimse kapıda kalmaz; internet yokken hesap değişmez
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'net-')); let hata = 0;
const ok = (c, m, x) => { if (!c) hata++; console.log((c ? '  ✓ ' : '  HATA ') + m + (c || x === undefined ? '' : ' → ' + JSON.stringify(x))); };
fs.writeFileSync(d + '/depo.mjs', "const D=globalThis.DEPO; export default { getItem: async k => (k in D.v ? D.v[k] : null), setItem: async (k, x) => { D.v[k] = String(x); }, removeItem: async k => { delete D.v[k]; } };");
fs.writeFileSync(d + '/yuzler.mjs', 'export const yuz = {}; export const yuzYaz = () => {}; export default {};');
fs.writeFileSync(d + '/net.mjs', fs.readFileSync(new URL('../mobil/src/net.js', import.meta.url), 'utf8').replace("'@react-native-async-storage/async-storage'", "'./depo.mjs'").replace("'./yuzler'", "'./yuzler.mjs'"));
globalThis.DEPO = { v: {} };
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
// sahte sunucu: gerçek kural gibi kullanılmış anahtar ikinci kez gelince bütün oturum iptal olur
const SV = { n: 0, kul: {}, ref: {}, anah: {}, kes: null, istek: [] };
const oturum = u => { const r = 'r' + (++SV.n), f = 'f' + SV.n; SV.ref[r] = { u, f, kul: false }; return cevap(u, r); };
const cevap = (u, r) => ({ access_token: 'x.' + b64({ sub: u, is_anonymous: SV.kul[u].anon, email: SV.kul[u].email || '' }) + '.y', refresh_token: r, expires_in: 3600, user: { id: u } });
const J = (o, s = 200) => ({ ok: s < 400, status: s, headers: { get: () => null }, json: async () => o });
globalThis.fetch = async (a, o) => {
  const y = a.replace(/^https:\/\/[^/]+/, ''), g = JSON.parse(o.body || '{}'); SV.istek.push(y + (g.a ? ':' + g.a : ''));
  if (SV.kes && SV.kes(y, g)) throw new Error('Network request failed');
  if (y === '/auth/v1/signup') { const u = 'u' + (++SV.n); SV.kul[u] = { anon: true, cip: 0, oy: false }; return J(oturum(u)); }
  if (y.includes('grant_type=refresh_token')) { const r = SV.ref[g.refresh_token]; if (!r || !SV.kul[r.u]) return J({ error_code: 'refresh_token_not_found' }, 400); if (SV.kul[r.u].yasak) return J({ error_code: 'user_banned' }, 403);
    if (r.kul || r.iptal) { Object.values(SV.ref).forEach(z => { if (z.f === r.f) z.iptal = true; }); return J({ error_code: 'refresh_token_already_used' }, 400); }
    r.kul = true; const n = 'r' + (++SV.n); SV.ref[n] = { u: r.u, f: r.f, kul: false }; return J(cevap(r.u, n)); }
  if (y.includes('grant_type=password')) { const u = Object.keys(SV.kul).find(k => SV.kul[k].email === g.email && SV.kul[k].sifre === g.password); return u ? J(oturum(u)) : J({ error_code: 'invalid_credentials' }, 400); }
  if (y === '/functions/v1/oyun') { const u = JSON.parse(Buffer.from(o.headers.Authorization.split('.')[1], 'base64url')).sub, k = SV.kul[u]; if (!k) return J({ ok: false }, 401);
    if (g.a === 'giris') { k.oy = true; return J({ ok: true, oyuncu: { id: u, cip: k.cip } }); }
    if (SV.eskiSunucu) return J({ ok: false, msg: 'Bilinmeyen istek.' });
    const gercek = e => e && !e.endsWith('.kahveokey.app');
    if (g.a === 'misafir_anahtar') { if (gercek(k.email)) return J({ ok: true, gerek: false }); const a = String(++SV.n).padStart(64, '0'); SV.anah[a] = u; return J({ ok: true, gerek: true, anahtar: a }); }
    if (g.a === 'misafir_don') { const h = SV.anah[g.anahtar], v = SV.kul[h]; if (!k.oy) delete SV.kul[u]; if (!v || h !== g.uid || gercek(v.email)) return J({ ok: true, don: false }); v.email = v.email || h + '@kurtarma.kahveokey.app'; v.anon = false; v.sifre = 's' + (++SV.n); return J({ ok: true, don: true, email: v.email, sifre: v.sifre }); }
  }
  return J({ ok: false }, 404);
};
let sira = 0; const ac = async () => { const N = await import(d + '/net.mjs?' + (++sira)); N.oturumDustuAyarla(() => { dustu++; }); return N; }; let dustu = 0;
const bekle = () => new Promise(r => setTimeout(r, 25)), eskit = () => { const s = JSON.parse(DEPO.v['okey101.oturum']); s.exp = 0; DEPO.v['okey101.oturum'] = JSON.stringify(s); };
const yeniMisafir = async () => { DEPO.v = {}; dustu = 0; const N = await ac(); await N.login(); await bekle(); const u = N.myId(); SV.kul[u].cip = 777; return u; };
const yedektenDon = async () => { const y = { ...DEPO.v }; eskit(); const N = await ac(); await N.login(); await bekle(); DEPO.v = y; eskit(); };   // yedek alındı, sonra anahtar yenilendi, sonra oyun silinip yedek geri geldi
const say = () => Object.keys(SV.kul).length;

let u = await yeniMisafir(); ok(JSON.parse(DEPO.v['okey101.anahtar'])[u].length === 64, 'yeni misafir anahtarını aldı');
{ const n = SV.istek.length; eskit(); const N = await ac(); await N.login(); await bekle(); ok(N.myId() === u && !SV.istek.slice(n).some(x => /anahtar|don|signup/.test(x)), 'normal giriş: eskisi gibi, ek istek yok', SV.istek.slice(n)); }
await yedektenDon(); { const n = say(), N = await ac(), r = await N.login(); ok(r.ok && N.myId() === u && r.oyuncu.cip === 777 && !dustu, 'silip yükledi: sormadan kendi hesabına ve çipine döndü', [N.myId(), u, r, dustu]); ok(say() === n, 'geçici hesap kalmadı'); eskit(); const M = await ac(); ok(await M.misafirHazirla() === false && M.myId() === u, 'kurtarılmış misafir "Misafir Girişi"nde aynı hesapta kalır'); }
await yedektenDon(); { const N = await ac(); ok(await N.misafirHazirla() === false && N.myId() === u, 'ikinci kez silip yükleyen de döner (düğmeyle)'); }
u = await yeniMisafir(); await yedektenDon(); { SV.kes = (y, g) => g.a === 'misafir_don'; const n = say(), N = await ac(); await N.login(); await N.login(); await N.misafirHazirla(); ok(JSON.parse(DEPO.v['okey101.oturum']).uid === u && !dustu, 'dönüş sırasında internet kesildi: hesap değişmedi, giriş ekranına atılmadı', dustu); ok(say() <= n + 1, 'tekrar tekrar denerken yığınla geçici hesap açılmadı', say() - n); SV.kes = null; await N.login(); ok(N.myId() === u && say() === n, 'internet gelince döndü, geçici hesap silindi'); }
u = await yeniMisafir(); await yedektenDon(); delete DEPO.v['okey101.anahtar']; { const N = await ac(); await N.login(); ok(dustu > 0, 'anahtarı olmayan eski misafir (BakBiBaaak): giriş ekranı'); const s = await N.misafirHazirla(); await N.login(); await bekle(); ok(s === 'eski' && N.myId() !== u && JSON.parse(DEPO.v['okey101.oturum.yedek']).some(x => x.uid === u), 'Misafir Girişi: kapıda kalmadı, yeni hesap açıldı, eskisi yedekte', s); }
u = await yeniMisafir(); eskit(); { SV.kes = () => true; const N = await ac(); const s = await N.misafirHazirla(); SV.kes = null; ok(s === false && JSON.parse(DEPO.v['okey101.oturum']).uid === u, 'internetsiz Misafir Girişi: hesap değişmedi'); }
u = await yeniMisafir(); SV.kul[u].yasak = true; eskit(); { const N = await ac(), n = say(); const s = await N.misafirHazirla(); ok(s === false && say() === n, 'yasaklı hesap bu yolla yeni hesap açamaz', s); }
u = await yeniMisafir(); await yedektenDon(); SV.kul[u].email = 'a@b.com'; SV.kul[u].anon = false; { const N = await ac(); await N.login(); ok(dustu > 0 && N.myId() === u && SV.kul[u].email === 'a@b.com', 'sonradan e-postaya bağlanan hesap anahtarla açılmaz'); }
u = await yeniMisafir(); SV.kul[u].email = 'c@d.com'; SV.kul[u].anon = false; eskit(); { const N = await ac(); ok(await N.misafirHazirla() === true && N.myId() !== u, 'e-postalı hesapta Misafir Girişi: eskisi gibi yeni misafir'); }
SV.eskiSunucu = true; u = await yeniMisafir(); ok(!DEPO.v['okey101.anahtar'] && u, 'sunucu eskiyse: giriş bozulmaz'); SV.eskiSunucu = false;
fs.rmSync(d, { recursive: true }); console.log(hata ? 'HATA ' + hata : 'MİSAFİR DÖNÜŞ TESTİ SORUNSUZ'); process.exit(hata ? 1 : 0);
