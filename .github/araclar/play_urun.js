// Google Play "tek seferlik ürünler": çip paketleri, isim kartı, kahvehane masaları.
// Varsayılan yalnızca gösterir; UYGULA=evet ise eksik ürünleri oluşturur ve etkinleştirir.
// Var olan ürüne dokunmaz, farklıysa yazar. Anahtar GitHub gizli değişkeni PLAY_SERVIS_JSON'dan gelir, ekrana basılmaz.
const crypto = require('crypto');
const PAKET = 'com.kahveusulu.okey101', SECENEK = 'standart';
const KOK = process.env.PLAY_API || 'https://androidpublisher.googleapis.com';
const UYGULA = process.env.UYGULA === 'evet';
const URUNLER = [   // App Store'dakiyle aynı ad, açıklama ve fiyat (asc_iap.js)
  { id: 'cip_50bin', ad: '50 Bin Çip', ac: 'Oyunda kullanmak için 50.000 çip', tl: 39.99 },
  { id: 'cip_250bin_2', ad: '250 Bin Çip', ac: 'Oyunda kullanmak için 250.000 çip', tl: 89.99 },
  { id: 'cip_500bin', ad: '500 Bin Çip', ac: 'Oyunda kullanmak için 500.000 çip', tl: 169.99 },
  { id: 'cip_1_5mn', ad: '1,5 Milyon Çip', ac: 'Oyunda kullanmak için 1.500.000 çip', tl: 349.99 },
  { id: 'cip_5mn', ad: '5 Milyon Çip', ac: 'Oyunda kullanmak için 5.000.000 çip', tl: 719.99 },
  { id: 'cip_25mn', ad: '25 Milyon Çip', ac: 'Oyunda kullanmak için 25.000.000 çip', tl: 1499 },
  { id: 'cip_100mn', ad: '100 Milyon Çip', ac: 'Oyunda kullanmak için 100.000.000 çip', tl: 2500 },
  { id: 'isim_karti', ad: 'İsim Değiştirme Kartı', ac: 'Kullanıcı adını bir kez değiştirme hakkı', tl: 99.99 },
  { id: 'kahvehane_3', ad: 'Kendi Kahvehanen 3 Masa', ac: 'Arkadaşlarınla 3 özel masa kurma hakkı', tl: 29.99 },
];
const para = (tl) => { const k = Math.round(tl * 100); return { currencyCode: 'TRY', units: String(Math.floor(k / 100)), nanos: (k % 100) * 1e7 }; };
const oku = (m) => m ? Number(m.units || 0) + (m.nanos || 0) / 1e9 : null;
const yaz = (m) => m ? oku(m).toFixed(2) + ' ' + m.currencyCode : 'yok';

async function jeton() {
  let s; try { s = JSON.parse(process.env.PLAY_SERVIS_JSON || ''); } catch { throw new Error('PLAY_SERVIS_JSON okunamadı: dosyanın tamamı { ile başlayıp } ile bitecek şekilde yapıştırılmalı'); }
  if (!s.client_email || !s.private_key) throw new Error('PLAY_SERVIS_JSON eksik: client_email ya da private_key yok');
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), t = Math.floor(Date.now() / 1000), adr = process.env.PLAY_JETON || 'https://oauth2.googleapis.com/token';
  const g = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: s.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 3000 });
  const j = g + '.' + crypto.sign('RSA-SHA256', Buffer.from(g), s.private_key).toString('base64url');
  const r = await fetch(adr, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: j }) });
  const o = await r.json(); if (!o.access_token) throw new Error('Google girişi olmadı: ' + (o.error_description || o.error || r.status));
  return o.access_token;
}
let T = '';
async function api(yontem, yol, govde) {
  const r = await fetch(KOK + '/androidpublisher/v3/applications/' + PAKET + yol, { method: yontem, headers: { Authorization: 'Bearer ' + T, 'Content-Type': 'application/json' }, body: govde ? JSON.stringify(govde) : undefined });
  const t = await r.text(); let j; try { j = t ? JSON.parse(t) : {}; } catch { j = { ham: t.slice(0, 300) }; }
  if (!r.ok) throw new Error(yontem + ' ' + yol.split('?')[0] + ' ' + r.status + ' ' + JSON.stringify(j.error ? { m: j.error.message, d: j.error.details } : j).slice(0, 700));
  return j;
}
async function liste() {
  const m = new Map(); let s = '';
  do { const j = await api('GET', '/oneTimeProducts?pageSize=100' + (s ? '&pageToken=' + encodeURIComponent(s) : '')); (j.oneTimeProducts || []).forEach(p => m.set(p.productId, p)); s = j.nextPageToken || ''; } while (s);
  return m;
}
const ozet = (p) => { const o = (p.purchaseOptions || [])[0] || {}, tr = (o.regionalPricingAndAvailabilityConfigs || []).find(x => x.regionCode === 'TR'); return { sec: o.purchaseOptionId, durum: o.state, tr: tr && tr.price, ulke: (o.regionalPricingAndAvailabilityConfigs || []).length, ad: ((p.listings || [])[0] || {}).title }; };

(async () => {
  T = await jeton(); console.log(UYGULA ? 'UYGULANIYOR' : 'YALNIZCA GÖSTERİLİYOR (değişiklik yok)');
  const once = await liste(); console.log("Play'deki ürün sayısı:", once.size);
  let aksayan = 0;
  for (const u of URUNLER) try {
    let p = once.get(u.id);
    if (!p) p = await api('GET', '/oneTimeProducts/' + u.id).catch(e => { if (!/ 404 /.test(e.message)) console.log('BAKILAMADI', u.id, e.message); return null; });   // taslak ürün listede görünmeyebilir
    if (process.env.AYRINTI === 'evet' && p) { const k = JSON.parse(JSON.stringify(p)); (k.purchaseOptions || []).forEach(o => { o.regionalPricingAndAvailabilityConfigs = (o.regionalPricingAndAvailabilityConfigs || []).filter(x => x.regionCode === 'TR'); }); console.log('AYRINTI', JSON.stringify(k)); }
    if (p) { const o = ozet(p); console.log('VAR ', u.id, '|', o.ad, '|', yaz(o.tr), '|', o.durum, oku(o.tr) === u.tl ? '' : '<< FİYAT FARKLI, olması gereken ' + u.tl, o.durum === 'ACTIVE' ? '' : '<< ETKİN DEĞİL');
      const l = (p.listings || [])[0] || {};
      if (l.title !== u.ad || l.description !== u.ac) {
        console.log('AD FARKLI', u.id, JSON.stringify(l.title), '->', JSON.stringify(u.ad));
        if (UYGULA) { await api('PATCH', '/onetimeproducts/' + u.id + '?updateMask=listings&regionsVersion.version=' + encodeURIComponent((p.regionsVersion || {}).version || '2026/01'), { packageName: PAKET, productId: u.id, listings: [{ languageCode: 'tr-TR', title: u.ad, description: u.ac }] }); console.log('AD DÜZELTİLDİ', u.id); }
      }
      continue; }
    const c = await api('POST', '/pricing:convertRegionPrices', { price: para(u.tl) });
    const bolge = Object.values(c.convertedRegionPrices || {}).map(x => ({ regionCode: x.regionCode, price: x.regionCode === 'TR' ? para(u.tl) : x.price, availability: 'AVAILABLE' }));
    if (!bolge.some(x => x.regionCode === 'TR')) throw new Error('Türkiye fiyatı gelmedi');
    const d = c.convertedOtherRegionsPrice, sur = (c.regionVersion || {}).version;
    const urun = { packageName: PAKET, productId: u.id, listings: [{ languageCode: 'tr-TR', title: u.ad, description: u.ac }],
      purchaseOptions: [{ purchaseOptionId: SECENEK, buyOption: { legacyCompatible: true }, regionalPricingAndAvailabilityConfigs: bolge, ...(d ? { newRegionsConfig: { usdPrice: d.usdPrice, eurPrice: d.eurPrice, availability: 'AVAILABLE' } } : {}) }] };
    if (!UYGULA) { console.log('YENİ', u.id, '|', u.ad, '| TR', yaz(para(u.tl)), '| ülke', bolge.length, '| bölge sürümü', sur); continue; }
    await api('PATCH', '/onetimeproducts/' + u.id + '?updateMask=listings,purchaseOptions&allowMissing=true&regionsVersion.version=' + encodeURIComponent(sur), urun);
    await api('POST', '/oneTimeProducts/' + u.id + '/purchaseOptions:batchUpdateStates', { requests: [{ activatePurchaseOptionRequest: { packageName: PAKET, productId: u.id, purchaseOptionId: SECENEK } }] });
    console.log('EKLENDİ', u.id);
  } catch (e) { aksayan++; console.log('EKLENEMEDİ', u.id, e.message); }
  if (aksayan) console.log('eklenemeyen:', aksayan);
  if (!UYGULA) return;
  const son = await liste(); let hata = 0;
  for (const u of URUNLER) { const p = son.get(u.id), o = p ? ozet(p) : {}, ok = p && oku(o.tr) === u.tl && o.durum === 'ACTIVE'; if (!ok) hata++; console.log(ok ? 'TAMAM' : 'SORUN', u.id, '|', o.ad, '|', yaz(o.tr), '|', o.durum); }
  if (hata) process.exit(1);
})().catch(e => { console.log('HATA', e.message); process.exit(1); });
