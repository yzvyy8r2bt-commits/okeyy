// App Store incelemesi: uygulama sürümü ve çip paketleri TEK başvuruda. Günlüğe iletişim bilgisi yazmaz.
// ADIM=bak (yalnız okur) | taslak (başvuruyu hazırlar, göndermez) | bekle (taslak gibi; gizlilik formu yayınlanana kadar 25 dk dener, göndermez) | gonder (hazır başvuruyu incelemeye gönderir)
const crypto = require('crypto'), fs = require('fs');
const KID = process.env.EXPO_ASC_KEY_ID, ISS = process.env.EXPO_ASC_ISSUER_ID, key = fs.readFileSync('/tmp/asc.p8', 'utf8');
const ADIM = process.env.ADIM || 'bak', Y = JSON.parse(fs.readFileSync('mobil/magaza/app-store.json'));
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = () => { const n = Math.floor(Date.now() / 1000), h = b64({ alg: 'ES256', kid: KID, typ: 'JWT' }), p = b64({ iss: ISS, iat: n, exp: n + 900, aud: 'appstoreconnect-v1' }); return h + '.' + p + '.' + crypto.sign('sha256', Buffer.from(h + '.' + p), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url'); };
const api = async (m, y, g) => {
  const r = await fetch('https://api.appstoreconnect.apple.com' + y, { method: m, headers: { Authorization: 'Bearer ' + jwt(), 'Content-Type': 'application/json' }, body: g ? JSON.stringify(g) : undefined }), t = await r.text();
  if (!r.ok) throw new Error(m + ' ' + y.split('?')[0] + ' ' + r.status + ' ' + t.replace(/\s+/g, ' ').slice(0, 3000));
  return t ? JSON.parse(t) : {};
};
const bekle = ms => new Promise(r => setTimeout(r, ms));
const rel = (type, id) => ({ data: { type, id } });
const durumu = x => x.attributes.appVersionState || x.attributes.appStoreState || x.attributes.state;
const ogeler = async id => {
  const d = await api('GET', '/v1/reviewSubmissions/' + id + '/items?limit=50&include=appStoreVersion,inAppPurchaseVersion');
  return (d.data || []).map(x => { const r = x.relationships || {}, a = r.appStoreVersion && r.appStoreVersion.data, b = r.inAppPurchaseVersion && r.inAppPurchaseVersion.data; return { oge: x.id, durum: x.attributes.state, tur: a ? 'surum' : b ? 'urun' : '?', id: (a || b || {}).id }; });
};
(async () => {
  const app = (await api('GET', '/v1/apps?filter[bundleId]=com.kahveusulu.okey101')).data[0].id;
  const V = (await api('GET', '/v1/apps/' + app + '/appStoreVersions?limit=10')).data;
  console.log('sürümler', V.map(x => x.attributes.versionString + ' ' + durumu(x)).join(' ; '));
  const v = V.find(x => x.attributes.versionString === Y.surum);
  const pk = (await api('GET', '/v1/appStoreVersions/' + v.id + '/build')).data;
  console.log('gönderilecek', Y.surum, durumu(v), '· paket', pk && pk.attributes.version, pk && pk.attributes.processingState, '· yayın', v.attributes.releaseType);
  const U = (await api('GET', '/v1/apps/' + app + '/inAppPurchasesV2?limit=50')).data, urunler = [];
  for (const u of U) {
    const s = (await api('GET', '/v2/inAppPurchases/' + u.id + '/versions?limit=20')).data || [];
    console.log('ürün', u.attributes.productId, u.attributes.state, '·', s.map(x => 'v' + x.attributes.version + ' ' + x.attributes.state).join(', ') || 'taslak yok');
    urunler.push({ ad: u.attributes.productId, durum: u.attributes.state, id: u.id, s });
  }
  const B = async () => (await api('GET', '/v1/reviewSubmissions?filter[app]=' + app + '&filter[platform]=IOS&limit=20')).data;
  const bas = await B();
  for (const x of bas) console.log('başvuru', x.id, x.attributes.state, x.attributes.submittedDate || 'gönderilmedi', JSON.stringify((await ogeler(x.id).catch(e => [e.message.slice(0, 200)])).map(o => o.tur ? o.tur + ':' + o.durum : o)));
  if (ADIM === 'bak') return;

  let t = bas.find(x => x.attributes.state === 'READY_FOR_REVIEW' && !x.attributes.submittedDate);
  if (ADIM === 'taslak' || ADIM === 'bekle') {
    try { const d = await api('GET', '/v1/appStoreVersions/' + v.id + '/appStoreReviewDetail'); await api('PATCH', '/v1/appStoreReviewDetails/' + d.data.id, { data: { type: 'appStoreReviewDetails', id: d.data.id, attributes: { notes: Y.inceleme_notu.join('\n') } } }); console.log('TAMAM inceleme notu'); } catch (e) { console.log('OLMADI inceleme notu', e.message); }
    if (!t) { t = (await api('POST', '/v1/reviewSubmissions', { data: { type: 'reviewSubmissions', attributes: { platform: 'IOS' }, relationships: { app: rel('apps', app) } } })).data; console.log('TAMAM başvuru taslağı açıldı', t.id); }
    const var_ = await ogeler(t.id);
    const ekle = async (ad, r, sus) => { try { await api('POST', '/v1/reviewSubmissionItems', { data: { type: 'reviewSubmissionItems', relationships: { reviewSubmission: rel('reviewSubmissions', t.id), ...r } } }); console.log('TAMAM eklendi', ad); return true; } catch (e) { if (!sus || !/APP_TRACKS_USERS/.test(e.message)) console.log('OLMADI', ad, e.message); return /APP_TRACKS_USERS/.test(e.message) ? null : false; } };
    if (!var_.some(o => o.id === v.id)) {
      const surum = sus => ekle('sürüm ' + Y.surum, { appStoreVersion: rel('appStoreVersions', v.id) }, sus), son = Date.now() + 25 * 60e3;
      let ok = await surum(ADIM === 'bekle');
      while (ok === null && ADIM === 'bekle' && Date.now() < son) { await bekle(20e3); ok = await surum(true); }
      console.log('sürüm eklendi mi:', !!ok, new Date().toISOString());
      if (!ok) { console.log('Sürüm eklenemedi, ürünlere geçilmedi.'); process.exitCode = 1; return; }
    }
    for (const u of urunler) {
      const s = u.s.find(x => x.attributes.state === 'PREPARE_FOR_SUBMISSION' || x.attributes.state === 'DEVELOPER_REJECTED');
      if (u.s.some(x => var_.some(o => o.id === x.id))) { console.log('zaten var', u.ad); continue; }
      if (!s) { console.log('OLMADI', u.ad, 'gönderilebilir taslağı yok'); continue; }
      if (!await ekle(u.ad, { inAppPurchaseVersion: rel('inAppPurchaseVersions', s.id) })) break;   // ilki olmazsa ötekileri zorlama
    }
    console.log('TASLAKTA', JSON.stringify((await ogeler(t.id)).map(o => o.tur + ':' + o.durum)), '· gönderilmedi');
    return;
  }
  if (ADIM === 'gonder') {
    if (!t) throw new Error('hazır taslak yok');
    const o = await ogeler(t.id), n = o.filter(x => x.tur === 'urun').length;
    if (!o.some(x => x.id === v.id) || n !== urunler.length) throw new Error('taslak eksik: sürüm ' + o.some(x => x.id === v.id) + ', ürün ' + n + '/' + urunler.length);
    await api('PATCH', '/v1/reviewSubmissions/' + t.id, { data: { type: 'reviewSubmissions', id: t.id, attributes: { submitted: true } } });
    for (let i = 0; i < 6; i++) { await bekle(5000); const x = (await api('GET', '/v1/reviewSubmissions/' + t.id)).data; console.log('başvuru durumu', x.attributes.state, x.attributes.submittedDate); if (/WAITING|IN_REVIEW/.test(x.attributes.state)) break; }
    const s = (await api('GET', '/v1/appStoreVersions/' + v.id)).data; console.log('SON', Y.surum, durumu(s));
    for (const u of (await api('GET', '/v1/apps/' + app + '/inAppPurchasesV2?limit=50')).data) console.log('ürün', u.attributes.productId, u.attributes.state);
  }
})().catch(e => { console.log('HATA', e.message); process.exit(1); });
