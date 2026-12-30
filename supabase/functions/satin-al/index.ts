// Kahve Usulü 101 Okey — çip satın alma doğrulaması (Supabase Edge Function)
// Telefon mağazadan aldığı makbuzu buraya yollar; makbuz gerçekse ve daha önce kullanılmadıysa
// kaç çip verileceğini söyler. Aynı makbuz ikinci kez (başka cihazdan) kullanılamaz.
//  - iPhone: StoreKit 2 makbuzu (JWS) — Apple'ın sertifika zinciriyle imza kontrolü, anahtar gerekmez
//  - Android: Google Play satın alma verisi + imzası — Play Console'daki lisans anahtarıyla kontrol
// İade: Apple bildirimi bu adrese gelir (signedPayload); Google'ınki her gece .github/workflows/gece.yml ile sorulur.
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as x509 from 'npm:@peculiar/x509@1';

x509.cryptoProvider.set(crypto);

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Content-Type': 'application/json' };
const cevap = (o: unknown, code = 200) => new Response(JSON.stringify(o), { status: code, headers: CORS });

const PAKET = 'com.kahveusulu.okey101';
// ürün → çip (yetkili liste burası; telefondaki liste sadece gösterim için)
const URUNLER: Record<string, number> = {
  cip_50bin: 50_000, cip_250bin: 250_000, cip_250bin_2: 250_000 /* Android'deki kimliği */, cip_500bin: 500_000, cip_1_5mn: 1_500_000,
  cip_5mn: 5_000_000, cip_25mn: 25_000_000, cip_100mn: 100_000_000,
  isim_karti: 0,   // isim değiştirme kartı: çip değil, hesaba 1 isim değiştirme hakkı
  kahvehane_3: 0,  // Kendi Kahvehanen: hesaba 3 özel masa kurma hakkı
};

const b64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const b64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const esit = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

let KOK: Uint8Array | null = null;   // Apple Root CA - G3 (Apple'ın sitesinden, bir kez)
async function appleKok() {
  if (!KOK) KOK = new Uint8Array(await (await fetch('https://www.apple.com/certificateauthority/AppleRootCA-G3.cer')).arrayBuffer());
  return KOK;
}

// Apple'ın imzaladığı veriyi (makbuz ya da mağaza bildirimi) sertifika zinciriyle doğrulayıp açar
async function appleAc(jws: string) {
  const [h, p, s] = jws.split('.');
  const head = JSON.parse(new TextDecoder().decode(b64u(h)));
  if (head.alg !== 'ES256' || !Array.isArray(head.x5c) || head.x5c.length < 3) throw new Error('makbuz biçimi');
  const zincir = head.x5c.map((c: string) => new x509.X509Certificate(b64(c)));
  if (!esit(new Uint8Array(zincir[zincir.length - 1].rawData), await appleKok())) throw new Error('kök sertifika');
  const now = new Date();
  for (let i = 0; i < zincir.length; i++) {
    const c = zincir[i];
    if (c.notBefore > now || c.notAfter < now) throw new Error('sertifika süresi');
    const ust = zincir[Math.min(i + 1, zincir.length - 1)];
    if (!(await c.verify({ publicKey: ust.publicKey, signatureOnly: true }))) throw new Error('zincir');
  }
  // Apple'ın makbuz imzalama sertifikası işareti (1.2.840.113635.100.6.11.1) ve ara sertifika (…6.2.1)
  if (!zincir[0].getExtension('1.2.840.113635.100.6.11.1') || !zincir[1].getExtension('1.2.840.113635.100.6.2.1')) throw new Error('sertifika türü');
  const key = await crypto.subtle.importKey('spki', new Uint8Array(zincir[0].publicKey.rawData), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, b64u(s), new TextEncoder().encode(h + '.' + p));
  if (!ok) throw new Error('imza');
  return JSON.parse(new TextDecoder().decode(b64u(p)));
}
async function appleDogrula(jws: string) {
  const t = await appleAc(jws);
  if (t.bundleId !== PAKET) throw new Error('paket');
  if (t.revocationDate) throw new Error('iade edilmiş');
  // appTransactionId: her Apple hesabı için tektir, oyun silinip yeniden yüklense de değişmez (veritabanında yalnız özeti durur)
  return { id: 'ios:' + t.transactionId, urun: String(t.productId), ortam: String(t.environment || ''), hesap: t.appTransactionId ? 'apple:' + t.appTransactionId : null };
}

// Apple'ın sunucu bildirimi (App Store Server Notifications V2): para iade edilince verilen çip ya da hak geri alınır.
// Apple 200 almazsa aynı bildirimi yeniden yollar; iade_isle aynı makbuzu ikinci kez işlemez.
async function appleBildirim(imzali: string) {
  const n = await appleAc(imzali), d = n.data || {};
  if (n.notificationType === 'TEST') return cevap({ ok: true, test: true });
  if (d.bundleId !== PAKET) throw new Error('paket');
  if ((n.notificationType === 'REFUND' || n.notificationType === 'REVOKE') && d.signedTransactionInfo) {
    const t = await appleAc(String(d.signedTransactionInfo));
    if (t.bundleId !== PAKET) throw new Error('paket');
    const { data, error } = await db.rpc('iade_isle', { p_id: 'ios:' + t.transactionId });
    if (error) { console.error('iade', error.message); return cevap({ ok: false }, 500); }
    console.log('iade', n.notificationType, JSON.stringify(data));
  }
  return cevap({ ok: true });
}

// Google Play iadeleri: GitHub'daki gece işi (gece.yml) iade edilen siparişleri Google hizmet hesabının anahtarıyla imzalayıp yollar.
// İmza, Google'ın o hesap için yayınladığı açık anahtarla doğrulanır; hesabın adresi gizli_ayar'da (play_servis_eposta).
async function googleIade(jwt: string) {
  const [h, p, imza] = jwt.split('.'), oku = (x: string) => JSON.parse(new TextDecoder().decode(b64u(x)));
  const bas = oku(h), g = oku(p), sn = Date.now() / 1000;
  if (bas.alg !== 'RS256' || g.aud !== 'okey-iade' || !(g.exp > sn) || !(g.iat < sn + 60) || g.exp - g.iat > 900 || !Array.isArray(g.siparis)) throw new Error('jeton');
  const { data: row } = await db.from('gizli_ayar').select('deger').eq('ad', 'play_servis_eposta').maybeSingle();
  if (!row || !row.deger || row.deger !== g.iss) throw new Error('tanımsız hesap ' + String(g.iss).slice(0, 120));
  const anahtarlar = await (await fetch('https://www.googleapis.com/service_accounts/v1/jwk/' + encodeURIComponent(g.iss))).json();
  const jwk = (anahtarlar.keys || []).find((k: { kid: string }) => k.kid === bas.kid); if (!jwk) throw new Error('anahtar');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(imza), new TextEncoder().encode(h + '.' + p)))) throw new Error('imza');
  let islenen = 0;
  for (const id of g.siparis.slice(0, 500)) {
    if (!/^[\w.:-]{5,400}$/.test(String(id))) continue;
    const { data, error } = await db.rpc('iade_isle', { p_id: 'and:' + id });
    if (error) { console.error('iade', error.message); return cevap({ ok: false }, 500); }
    if (data && data.islendi) islenen++;
  }
  return cevap({ ok: true, islenen });
}

async function googleDogrula(data: string, imza: string) {
  const { data: row } = await db.from('gizli_ayar').select('deger').eq('ad', 'play_lisans_anahtari').maybeSingle();
  if (!row || !row.deger) throw new Error('Android anahtarı henüz girilmedi');
  const key = await crypto.subtle.importKey('spki', b64(String(row.deger).replace(/\s+/g, '')), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-1' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64(imza), new TextEncoder().encode(data));
  if (!ok) throw new Error('imza');
  const t = JSON.parse(data);
  if (t.packageName !== PAKET) throw new Error('paket');
  if (t.purchaseState !== 0 && t.purchaseState !== undefined) throw new Error('ödeme tamamlanmadı');
  return { id: 'and:' + (t.orderId || t.purchaseToken), urun: String(t.productId), ortam: t.orderId ? 'Production' : 'Test', hesap: null as string | null };   // Google kimin aldığını söylemez
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return cevap({});
  try {
    const b = await req.json();
    if (typeof b.signedPayload === 'string') { try { return await appleBildirim(b.signedPayload); } catch (e) { console.error('apple bildirimi', (e as Error).message); return cevap({ ok: false }, 400); } }
    if (typeof b.googleIade === 'string') { try { return await googleIade(b.googleIade); } catch (e) { console.error('google iadesi', (e as Error).message); return cevap({ ok: false }, 400); } }
    const cihaz = String(b.cihaz || '').slice(0, 40);
    if (!cihaz) return cevap({ ok: false, msg: 'cihaz' });
    const m = b.platform === 'ios' ? await appleDogrula(String(b.token || '')) : await googleDogrula(String(b.data || ''), String(b.imza || ''));
    const cip = URUNLER[m.urun];
    if (cip === undefined) return cevap({ ok: false, msg: 'bilinmeyen ürün' });
    // ilk alışveriş fırsatı telefon başına bir kez. Android: telefonun numarası (saklanmaz, özeti saklanır); iPhone: yalnız "kullanildi" işareti
    const telefon = /^(a:[0-9a-f]{8,32}|kullanildi)$/.test(String(b.telefon || '')) ? String(b.telefon) : null;
    const hediyeKime = b.hediye_kime && /^[0-9a-f-]{36}$/i.test(String(b.hediye_kime)) && cip > 0 ? String(b.hediye_kime) : null;
    // bota paralı hediye çip kaldırıldı (24 Aralık 2026): eski sürümden gelirse para boşa gitmez, çip alanın kendi hesabına eklenir
    // her alışveriş online hesaba işlenir: kim olduğunu oturum anahtarından öğren. Hesap bilinmiyorsa hiçbir şey yazılmaz, telefon yeniden dener
    // (eskiden çevrimdışı moddayken tamamlanan alışverişin çipi telefondaki eski cüzdana gidiyor, hesapta görünmüyordu)
    let uid: string | null = null;
    const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
    if (jwt) { const { data: au } = await db.auth.getUser(jwt).catch(() => ({ data: null } as any)); uid = au?.user?.id || null; }
    if (!uid) return cevap({ ok: false, msg: 'Hesaba bağlanılamadı, tekrar denenecek.' });
    // makbuz ve çip TEK İŞLEMDE (veritabanındaki satin_al_isle): ya ikisi birden olur ya hiçbiri; hata olursa telefon yeniden dener
    const { data, error } = await db.rpc('satin_al_isle', { p_id: m.id, p_platform: String(b.platform), p_urun: m.urun, p_cip: cip, p_cihaz: cihaz, p_ortam: m.ortam,
      p_uid: uid, p_online: true, p_kime: hediyeKime, p_bot: null, p_telefon: telefon, p_magaza: m.hesap });
    if (error || !data) { console.error('satın alma', m.id, error?.message); return cevap({ ok: false, msg: 'Çip eklenemedi, tekrar denenecek.' }); }
    return cevap(data);
  } catch (e) {
    return cevap({ ok: false, msg: String((e as Error).message || e) });
  }
});
