// App Store Connect: uygulama içi satın alma ürünlerini kurar (tüketilebilir).
// Ürün yoksa oluşturur; Türkçe ad/açıklama, TL fiyatı ve tüm ülkelerde satış ekler. UYGULA=evet değilse sadece ne yapacağını yazar.
const crypto = require('crypto'), fs = require('fs');
const KID = process.env.EXPO_ASC_KEY_ID, ISS = process.env.EXPO_ASC_ISSUER_ID, key = fs.readFileSync('/tmp/asc.p8', 'utf8');
const UYGULA = process.env.UYGULA === 'evet';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function jwt() {
  const now = Math.floor(Date.now() / 1000);
  const h = b64({ alg: 'ES256', kid: KID, typ: 'JWT' }), p = b64({ iss: ISS, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
  return h + '.' + p + '.' + crypto.sign('sha256', Buffer.from(h + '.' + p), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
}
async function api(yol, yontem = 'GET', govde) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + yol, { method: yontem, headers: { Authorization: 'Bearer ' + jwt(), 'Content-Type': 'application/json' }, body: govde ? JSON.stringify(govde) : undefined });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { j = { ham: t }; }
  if (!r.ok) { console.log('HATA', yontem, yol, r.status, JSON.stringify(j.errors || j).slice(0, 600)); return null; }
  return j || {};
}
const URUNLER = [
  { id: 'cip_50bin', ad: '50 Bin Çip', ac: 'Oyunda kullanmak için 50.000 çip', tl: 39.99 },
  { id: 'cip_250bin', ad: '250 Bin Çip', ac: 'Oyunda kullanmak için 250.000 çip', tl: 89.99 },
  { id: 'cip_500bin', ad: '500 Bin Çip', ac: 'Oyunda kullanmak için 500.000 çip', tl: 169.99 },
  { id: 'cip_1_5mn', ad: '1,5 Milyon Çip', ac: 'Oyunda kullanmak için 1.500.000 çip', tl: 349.99 },
  { id: 'cip_5mn', ad: '5 Milyon Çip', ac: 'Oyunda kullanmak için 5.000.000 çip', tl: 719.99 },
  { id: 'cip_25mn', ad: '25 Milyon Çip', ac: 'Oyunda kullanmak için 25.000.000 çip', tl: 1499 },
  { id: 'cip_100mn', ad: '100 Milyon Çip', ac: 'Oyunda kullanmak için 100.000.000 çip', tl: 2500 },
  { id: 'isim_karti', ad: 'İsim Değiştirme Kartı', ac: 'Kullanıcı adını bir kez değiştirme hakkı', tl: 99.99 },
  { id: 'kahvehane_3', ad: 'Kendi Kahvehanen 3 Masa', ac: 'Arkadaşlarınla 3 özel masa kurma hakkı', tl: 29.99 },
];
(async () => {
  const a = await api('/v1/apps?filter[bundleId]=com.kahveusulu.okey101'); const app = a.data[0];
  console.log('uygulama', app.id, UYGULA ? '(UYGULANIYOR)' : '(deneme: değişiklik yok)');
  const var_ = await api('/v1/apps/' + app.id + '/inAppPurchasesV2?limit=200');
  const mevcut = new Map((var_.data || []).map(x => [x.attributes.productId, x]));
  const ter = await api('/v1/territories?limit=200');
  const ulkeler = (ter.data || []).map(x => ({ type: 'territories', id: x.id }));
  console.log('ülke sayısı', ulkeler.length);
  for (const u of URUNLER) {
    let urun = mevcut.get(u.id);
    console.log('\n==', u.id, urun ? 'VAR (' + urun.attributes.state + ')' : 'YOK, oluşturulacak');
    if (!urun) {
      if (!UYGULA) continue;
      const r = await api('/v2/inAppPurchases', 'POST', { data: { type: 'inAppPurchases', attributes: { name: u.ad, productId: u.id, inAppPurchaseType: 'CONSUMABLE', reviewNote: 'Oyun içi sanal çip / hak. Satın alma sonrası sunucu makbuzu doğrular ve hesaba ekler.' }, relationships: { app: { data: { type: 'apps', id: app.id } } } } });
      if (!r) continue; urun = r.data; console.log('oluşturuldu', urun.id);
    }
    const id = urun.id;
    // Türkçe ad ve açıklama
    const lok = await api('/v2/inAppPurchases/' + id + '/inAppPurchaseLocalizations');
    const tr = (lok && lok.data || []).find(x => x.attributes.locale === 'tr');
    if (!tr) { console.log('Türkçe metin ekleniyor'); if (UYGULA) await api('/v1/inAppPurchaseLocalizations', 'POST', { data: { type: 'inAppPurchaseLocalizations', attributes: { locale: 'tr', name: u.ad, description: u.ac }, relationships: { inAppPurchaseV2: { data: { type: 'inAppPurchases', id } } } } }); }
    // fiyat (Türkiye taban ülke)
    const pp = await api('/v2/inAppPurchases/' + id + '/pricePoints?filter[territory]=TUR&limit=8000');
    const nok = (pp && pp.data || []).map(x => ({ id: x.id, tl: parseFloat(x.attributes.customerPrice) })).filter(x => x.tl > 0).sort((x, y) => Math.abs(x.tl - u.tl) - Math.abs(y.tl - u.tl))[0];
    console.log('istenen', u.tl, 'TL → Apple fiyat noktası', nok && nok.tl, 'TL');
    const ps = await api('/v2/inAppPurchases/' + id + '/iapPriceSchedule');
    const fiyatVar = ps && ps.data && ps.data.id;
    const FIYAT_YENI = process.env.FIYAT === 'evet';   // var olan fiyatı da değiştir
    if (nok && UYGULA && (!fiyatVar || FIYAT_YENI)) {
      await api('/v1/inAppPurchasePriceSchedules', 'POST', {
        data: { type: 'inAppPurchasePriceSchedules', relationships: { inAppPurchase: { data: { type: 'inAppPurchases', id } }, baseTerritory: { data: { type: 'territories', id: 'TUR' } }, manualPrices: { data: [{ type: 'inAppPurchasePrices', id: '${f1}' }] } } },
        included: [{ type: 'inAppPurchasePrices', id: '${f1}', attributes: { startDate: null }, relationships: { inAppPurchasePricePoint: { data: { type: 'inAppPurchasePricePoints', id: nok.id } } } }],
      }) && console.log('fiyat kondu');
    } else if (fiyatVar) console.log('fiyat zaten var (değiştirmek için fiyat=evet)');
    // satışta olacağı ülkeler (hepsi)
    const av = await api('/v2/inAppPurchases/' + id + '/inAppPurchaseAvailability');
    if (!(av && av.data && av.data.id) && UYGULA) await api('/v1/inAppPurchaseAvailabilities', 'POST', { data: { type: 'inAppPurchaseAvailabilities', attributes: { availableInNewTerritories: true }, relationships: { inAppPurchase: { data: { type: 'inAppPurchases', id } }, availableTerritories: { data: ulkeler } } } }) && console.log('ülkeler eklendi');
  }
  // inceleme ekran görüntüsü (mağaza ekranı): ürünlerde yoksa yükle
  if (UYGULA && fs.existsSync('.github/araclar/iap_ekran.png')) {
    const dosya = fs.readFileSync('.github/araclar/iap_ekran.png');
    const md5 = crypto.createHash('md5').update(dosya).digest('hex');
    const hepsi = await api('/v1/apps/' + app.id + '/inAppPurchasesV2?limit=200');
    for (const x of (hepsi && hepsi.data) || []) {
      const ss = await api('/v2/inAppPurchases/' + x.id + '/appStoreReviewScreenshot');
      if (ss && ss.data && ss.data.id && ss.data.attributes && ss.data.attributes.assetDeliveryState && ss.data.attributes.assetDeliveryState.state !== 'FAILED') { console.log('ekran var', x.attributes.productId); continue; }
      const r = await api('/v1/inAppPurchaseAppStoreReviewScreenshots', 'POST', { data: { type: 'inAppPurchaseAppStoreReviewScreenshots', attributes: { fileName: 'magaza.png', fileSize: dosya.length }, relationships: { inAppPurchaseV2: { data: { type: 'inAppPurchases', id: x.id } } } } });
      if (!r) continue;
      for (const op of r.data.attributes.uploadOperations || []) {
        const h = {}; for (const q of op.requestHeaders || []) h[q.name] = q.value;
        const up = await fetch(op.url, { method: op.method, headers: h, body: dosya.subarray(op.offset, op.offset + op.length) });
        if (!up.ok) console.log('yükleme hatası', up.status);
      }
      const c = await api('/v1/inAppPurchaseAppStoreReviewScreenshots/' + r.data.id, 'PATCH', { data: { type: 'inAppPurchaseAppStoreReviewScreenshots', id: r.data.id, attributes: { uploaded: true, sourceFileChecksum: md5 } } });
      console.log('ekran yüklendi', x.attributes.productId, !!c);
    }
  }
  const son = await api('/v1/apps/' + app.id + '/inAppPurchasesV2?limit=200');
  console.log('\nSON DURUM'); for (const x of (son && son.data) || []) console.log('ürün', x.attributes.productId, x.attributes.state);
})();
