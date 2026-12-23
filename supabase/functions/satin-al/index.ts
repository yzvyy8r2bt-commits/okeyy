// Kahve Usulü 101 Okey — çip satın alma doğrulaması (Supabase Edge Function)
// Telefon mağazadan aldığı makbuzu buraya yollar; makbuz gerçekse ve daha önce kullanılmadıysa
// kaç çip verileceğini söyler. Aynı makbuz ikinci kez (başka cihazdan) kullanılamaz.
//  - iPhone: StoreKit 2 makbuzu (JWS) — Apple'ın sertifika zinciriyle imza kontrolü, anahtar gerekmez
//  - Android: Google Play satın alma verisi + imzası — Play Console'daki lisans anahtarıyla kontrol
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

async function appleDogrula(jws: string) {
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
  const t = JSON.parse(new TextDecoder().decode(b64u(p)));
  if (t.bundleId !== PAKET) throw new Error('paket');
  if (t.revocationDate) throw new Error('iade edilmiş');
  return { id: 'ios:' + t.transactionId, urun: String(t.productId), ortam: String(t.environment || '') };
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
  return { id: 'and:' + (t.orderId || t.purchaseToken), urun: String(t.productId), ortam: t.orderId ? 'Production' : 'Test' };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return cevap({});
  try {
    const b = await req.json();
    const cihaz = String(b.cihaz || '').slice(0, 40);
    if (!cihaz) return cevap({ ok: false, msg: 'cihaz' });
    const m = b.platform === 'ios' ? await appleDogrula(String(b.token || '')) : await googleDogrula(String(b.data || ''), String(b.imza || ''));
    const cip = URUNLER[m.urun];
    if (cip === undefined) return cevap({ ok: false, msg: 'bilinmeyen ürün' });
    // isim kartı online hesaba işlenir: kim olduğunu oturum anahtarından öğren
    let uid: string | null = null;
    let hediyeKime = b.hediye_kime && /^[0-9a-f-]{36}$/i.test(String(b.hediye_kime)) && cip > 0 ? String(b.hediye_kime) : null;
    // masadaki bota hediye çip: botun çipine eklenir
    let hediyeBot = !hediyeKime && b.hediye_bot && cip > 0 ? String(b.hediye_bot).slice(0, 40) : null;
    if (hediyeBot) { const { data: bt } = await db.from('bot_oyuncu').select('ad').eq('ad', hediyeBot).maybeSingle(); if (!bt) hediyeBot = null; }
    {   // çip, isim kartı ve kahvehane hakkı online hesaba işlenir: kim olduğunu oturum anahtarından öğren
      const jwt = (req.headers.get('Authorization') || '').replace('Bearer ', '');
      if (jwt) { const { data: au } = await db.auth.getUser(jwt).catch(() => ({ data: null } as any)); uid = au?.user?.id || null; }
      if (!uid && (m.urun === 'isim_karti' || m.urun === 'kahvehane_3' || hediyeKime || b.online)) return cevap({ ok: false, msg: 'Hesaba bağlanılamadı, tekrar denenecek.' });
    }
    // arkadaşa hediye çip: sadece kabul edilmiş arkadaşa; çip alıcının "Topla" bekleyen hediyesine yazılır
    let hediyeDogrudan = false;
    if (hediyeKime) {
      const { data: ar } = await db.from('arkadaslar').select('id').eq('durum', 'kabul')
        .or(`and(kimden.eq.${uid},kime.eq.${hediyeKime}),and(kimden.eq.${hediyeKime},kime.eq.${uid})`).limit(1);
      hediyeDogrudan = !ar || !ar.length;   // arkadaş değil (oyun içi profilden): çip doğrudan o oyuncunun hesabına geçer
      if (hediyeDogrudan) {
        const { data: al } = await db.from('oyuncular').select('id').eq('id', hediyeKime).maybeSingle();
        if (!al || hediyeKime === uid) { hediyeKime = null; hediyeDogrudan = false; }   // oyuncu yoksa para boşa gitmesin: alana eklenir
      }
    }
    const { error } = await db.from('satin_alimlar').insert({ id: m.id, platform: b.platform, urun: m.urun, cip, cihaz, ortam: m.ortam });
    if (error) {
      // aynı makbuz daha önce geldiyse: aynı cihazsa tekrar onayla (çip telefonda bir kez eklenir), başka cihazsa reddet
      const { data: eski } = await db.from('satin_alimlar').select('cihaz').eq('id', m.id).maybeSingle();
      if (!eski || eski.cihaz !== cihaz) return cevap({ ok: false, msg: 'Bu satın alma daha önce kullanılmış' });
      const bak = uid ? (await db.from('oyuncular').select('cip').eq('id', uid).maybeSingle()).data : null;
      return cevap({ ok: true, id: m.id, urun: m.urun, cip, tekrar: true, hediye: !!hediyeKime || !!hediyeBot, hesap: !!uid && !!b.online, bakiye: bak ? bak.cip : null });
    }
    if (hediyeBot) {
      await db.rpc('bot_cip', { ad_: hediyeBot, fark: cip });
      return cevap({ ok: true, id: m.id, urun: m.urun, cip, hediye: true, dogrudan: true });
    }
    if (hediyeKime) {
      if (hediyeDogrudan) {
        await db.rpc('cip_degistir', { kim: hediyeKime, miktar: cip });
        await db.from('cip_hediyeleri').insert({ kimden: uid, kime: hediyeKime, miktar: cip, tur: 'satin', toplandi: new Date().toISOString() });
      } else await db.from('cip_hediyeleri').insert({ kimden: uid, kime: hediyeKime, miktar: cip, tur: 'satin' });
      return cevap({ ok: true, id: m.id, urun: m.urun, cip, hediye: true, dogrudan: hediyeDogrudan });
    }
    if (uid && m.urun === 'isim_karti') {
      const { data: o } = await db.from('oyuncular').select('isim_hakki').eq('id', uid).maybeSingle();
      await db.from('oyuncular').update({ isim_hakki: ((o && o.isim_hakki) || 0) + 1 }).eq('id', uid);
    }
    if (uid && m.urun === 'kahvehane_3') {
      const { data: o } = await db.from('oyuncular').select('kahvehane_hakki').eq('id', uid).maybeSingle();
      await db.from('oyuncular').update({ kahvehane_hakki: ((o && o.kahvehane_hakki) || 0) + 3 }).eq('id', uid);
    }
    if (uid && b.online && cip > 0) {   // çevrimiçi hesap: çip sunucudaki hesaba eklenir
      const { data: yeni, error: ce } = await db.rpc('cip_degistir', { kim: uid, miktar: cip });
      if (ce) return cevap({ ok: false, msg: 'Çip eklenemedi, tekrar denenecek.' });
      return cevap({ ok: true, id: m.id, urun: m.urun, cip, hesap: true, bakiye: yeni });
    }
    return cevap({ ok: true, id: m.id, urun: m.urun, cip });
  } catch (e) {
    return cevap({ ok: false, msg: String((e as Error).message || e) });
  }
});
