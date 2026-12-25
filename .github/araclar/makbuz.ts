// makbuz-deneme.yml: satin-al fonksiyonunun KENDİ kodunu çalıştırır
import * as x509 from 'npm:@peculiar/x509@1';
let hata = 0; const ok = (c: unknown, m: string, x: unknown = '') => { console.log((c ? '  ✓ ' : '  HATA ') + m, c ? '' : String(x)); if (!c) hata++; };
Deno.env.set('SUPABASE_URL', 'http://127.0.0.1:9'); Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'x');
const kaynak = Deno.readTextFileSync('supabase/functions/satin-al/index.ts').replace('Deno.serve(', '((f: any) => { (globalThis as any).F = f; })(') + '\nexport { appleAc, appleDogrula, appleKok };\n';
let no = 0; const yukle = async () => { const f = `/tmp/fn${++no}.ts`; Deno.writeTextFileSync(f, kaynak); return await import('file://' + f); };
const kok = Deno.readFileSync('/tmp/kok.cer'), ara = Deno.readFileSync('/tmp/ara.cer');
const D = Date; const saat = (t: number | null) => { (globalThis as any).Date = t === null ? D : class extends D { constructor(...a: any[]) { if (a.length) super(...(a as [any])); else super(t); } static now() { return t; } } as any; };
const b64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const firlat = async (f: () => Promise<unknown>) => { try { await f(); return ''; } catch (e) { return (e as Error).message; } };

console.log('1) Apple\'ın kendi sertifikaları');
x509.cryptoProvider.set(crypto);
const K = new x509.X509Certificate(kok), A = new x509.X509Certificate(ara);
ok(await K.verify({ publicKey: K.publicKey, signatureOnly: true }), 'kök sertifika kendi imzasını doğruluyor'); ok(await A.verify({ publicKey: K.publicKey, signatureOnly: true }), 'ara sertifika kökle doğrulanıyor'); ok(A.getExtension('1.2.840.113635.100.6.2.1'), 'ara sertifikanın işareti var');

console.log('2) Apple\'ın gerçekten imzaladığı örnekler');
const M = await yukle(); let gercek = 0; const s = Deno.readTextFileSync('/tmp/ornekler.txt').split('\n').filter(Boolean);
for (const j of s) {
  let h: any; try { h = JSON.parse(new TextDecoder().decode(b64(j.split('.')[0]))); } catch { continue; }
  if (!Array.isArray(h.x5c) || h.x5c.length < 3) continue;
  const son = b64(h.x5c[h.x5c.length - 1]); if (son.length !== kok.length || !son.every((v, i) => v === kok[i])) continue;
  const yaprak = new x509.X509Certificate(b64(h.x5c[0])); gercek++;
  saat(yaprak.notBefore.getTime() + 864e5);
  let t: any = null; const e = await firlat(async () => { t = await M.appleAc(j); }); saat(null);
  ok(!e && t, `gerçek örnek ${gercek}: imza zinciri doğrulandı (${t && (t.type || t.notificationType || Object.keys(t).slice(0, 3).join())}, sertifika ${yaprak.notBefore.toISOString().slice(0, 10)}–${yaprak.notAfter.toISOString().slice(0, 10)})`, e);
  const p = j.split('.'); const boz = p[1].slice(0, 20) + (p[1][20] === 'A' ? 'B' : 'A') + p[1].slice(21);
  saat(yaprak.notBefore.getTime() + 864e5); const e2 = await firlat(() => M.appleAc(p[0] + '.' + boz + '.' + p[2])); saat(null); ok(e2 === 'imza', 'değiştirilmiş makbuz reddediliyor', e2 || 'kabul edildi');
  if (gercek >= 4) break;
}
console.log('  bulunan gerçek örnek:', gercek, '/', s.length);

console.log('3) Aynı yapıda taze zincir, istek baştan sona');
const p384 = { name: 'ECDSA', namedCurve: 'P-384' }, p256 = { name: 'ECDSA', namedCurve: 'P-256' }, s384 = { name: 'ECDSA', hash: 'SHA-384' };
const uret = async (a: any) => await crypto.subtle.generateKey(a, true, ['sign', 'verify']) as CryptoKeyPair;
const [k1, k2, k3] = [await uret(p384), await uret(p384), await uret(p256)], nb = new Date(Date.now() - 864e5), na = new Date(Date.now() + 864e5 * 30);
const isaret = (o: string) => new x509.Extension(o, false, new Uint8Array([5, 0]));
const c1 = await x509.X509CertificateGenerator.create({ serialNumber: '01', subject: 'CN=Kok', issuer: 'CN=Kok', notBefore: nb, notAfter: na, signingAlgorithm: s384 as any, publicKey: k1.publicKey, signingKey: k1.privateKey });
const c2 = await x509.X509CertificateGenerator.create({ serialNumber: '02', subject: 'CN=Ara', issuer: 'CN=Kok', notBefore: nb, notAfter: na, signingAlgorithm: s384 as any, publicKey: k2.publicKey, signingKey: k1.privateKey, extensions: [isaret('1.2.840.113635.100.6.2.1')] });
const c3 = await x509.X509CertificateGenerator.create({ serialNumber: '03', subject: 'CN=Yaprak', issuer: 'CN=Ara', notBefore: nb, notAfter: na, signingAlgorithm: s384 as any, publicKey: k3.publicKey, signingKey: k2.privateKey, extensions: [isaret('1.2.840.113635.100.6.11.1')] });
const e64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)), u64 = (b: Uint8Array) => e64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), te = new TextEncoder();
const makbuz = async (g: unknown) => { const h = u64(te.encode(JSON.stringify({ alg: 'ES256', x5c: [c3, c2, c1].map(c => e64(new Uint8Array(c.rawData))) }))), p = u64(te.encode(JSON.stringify(g))); return h + '.' + p + '.' + u64(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k3.privateKey, te.encode(h + '.' + p)))); };
let kokAdres = new Uint8Array(c1.rawData), cagri: any[] = []; const F0 = globalThis.fetch;
globalThis.fetch = (async (u: any, o: any) => {
  const a = String(u?.url || u), g = o?.body ?? (u?.body ? await new Response(u.body).text() : '');
  if (a.includes('AppleRootCA-G3')) return new Response(kokAdres);
  if (a.includes('/auth/v1/user')) return new Response(JSON.stringify({ id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated', email: '' }), { headers: { 'Content-Type': 'application/json' } });
  if (a.includes('/rpc/')) { cagri.push({ a: a.split('/rpc/')[1], g: JSON.parse(String(g)) }); return new Response(JSON.stringify({ ok: true, cip: cagri[cagri.length - 1].g.p_cip, hesap: true, bakiye: 100000 }), { headers: { 'Content-Type': 'application/json' } }); }
  return F0(u, o);
}) as any;
await yukle(); const F = (globalThis as any).F;
const iste = async (token: string) => await (await F(new Request('http://x', { method: 'POST', headers: { Authorization: 'Bearer y' }, body: JSON.stringify({ platform: 'ios', token, cihaz: 'deneme', online: true }) }))).json();
const temel = { transactionId: '2000000123', originalTransactionId: '2000000123', bundleId: 'com.kahveusulu.okey101', type: 'Consumable', environment: 'Sandbox', quantity: 1 };
for (const [u, c] of Object.entries({ cip_50bin: 5e4, cip_250bin: 25e4, cip_500bin: 5e5, cip_1_5mn: 15e5, cip_5mn: 5e6, cip_25mn: 25e6, cip_100mn: 1e8, isim_karti: 0, kahvehane_3: 0 })) {
  const r = await iste(await makbuz({ ...temel, productId: u })), k = cagri[cagri.length - 1]; ok(r.ok && k?.a === 'satin_al_isle' && k.g.p_urun === u && k.g.p_cip === c && k.g.p_ortam === 'Sandbox' && k.g.p_id === 'ios:2000000123', `${u}: inceleme (Sandbox) alımı kabul, ${c} çip`, JSON.stringify(r) + JSON.stringify(k));
}
let r = await iste(await makbuz({ ...temel, productId: 'cip_50bin', bundleId: 'com.baska.uygulama' })); ok(!r.ok && r.msg === 'paket', 'başka uygulamanın makbuzu reddediliyor', JSON.stringify(r));
r = await iste(await makbuz({ ...temel, productId: 'cip_50bin', revocationDate: 1 })); ok(!r.ok && /iade/.test(r.msg), 'iade edilmiş makbuz reddediliyor', JSON.stringify(r));
kokAdres = kok; await yukle(); r = await (await (globalThis as any).F(new Request('http://x', { method: 'POST', body: JSON.stringify({ platform: 'ios', token: await makbuz({ ...temel, productId: 'cip_50bin' }), cihaz: 'd', online: true }) }))).json(); ok(!r.ok && r.msg === 'kök sertifika', 'Apple olmayan zincir reddediliyor', JSON.stringify(r));
console.log(hata ? 'SORUN ' + hata : 'MAKBUZ KONTROLÜ SORUNSUZ'); Deno.exit(hata ? 1 : 0);
