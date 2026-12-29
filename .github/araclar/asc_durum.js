// App Store Connect: uygulamanın sürümleri ve durumları (salt okunur)
const crypto = require('crypto'), fs = require('fs');
const KID = process.env.EXPO_ASC_KEY_ID, ISS = process.env.EXPO_ASC_ISSUER_ID, key = fs.readFileSync('/tmp/asc.p8', 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000);
const h = b64({ alg: 'ES256', kid: KID, typ: 'JWT' }), p = b64({ iss: ISS, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
const jwt = h + '.' + p + '.' + crypto.sign('sha256', Buffer.from(h + '.' + p), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
const api = async (y) => (await fetch('https://api.appstoreconnect.apple.com' + y, { headers: { Authorization: 'Bearer ' + jwt } })).json();
(async () => {
  const a = await api('/v1/apps?filter[bundleId]=com.kahveusulu.okey101'); const app = a.data[0];
  console.log('uygulama', app.id, app.attributes.name);
  const v = await api('/v1/apps/' + app.id + '/appStoreVersions?limit=5');
  for (const x of v.data) console.log('sürüm', x.attributes.versionString, x.attributes.appStoreState || x.attributes.appVersionState, x.attributes.createdDate);
  const b = await api('/v1/builds?filter[app]=' + app.id + '&sort=-uploadedDate&limit=4&include=preReleaseVersion');
  for (const x of b.data) {
    const d = await api('/v1/builds/' + x.id + '/buildBetaDetail');
    console.log('paket', x.attributes.version, x.attributes.processingState, x.attributes.uploadedDate, 'süresi bitti:', x.attributes.expired, 'şifreleme:', x.attributes.usesNonExemptEncryption, 'iç test:', d.data && d.data.attributes.internalBuildState, 'dış test:', d.data && d.data.attributes.externalBuildState);
  }
  const gr = await api('/v1/apps/' + app.id + '/betaGroups');
  for (const x of gr.data || []) console.log('grup', x.id, x.attributes.name, 'iç:', x.attributes.isInternalGroup, 'tüm paketler:', x.attributes.hasAccessToAllBuilds);
  // denemeciler: yalnız sayı ve durum yazılır, ad ve e-posta yazılmaz (kayıtlar herkese açık)
  for (const x of gr.data || []) { const t = await api('/v1/betaGroups/' + x.id + '/betaTesters?limit=50'); if (t.errors) console.log('denemeci hata', t.errors[0].status, t.errors[0].title); else console.log('denemeci sayısı', t.data.length, t.data.map(y => y.attributes.inviteType + '/' + y.attributes.state).join(' ')); }
  const us = await api('/v1/users?limit=20'); console.log('hesap kullanıcısı', us.errors ? us.errors[0].title : us.data.length + ' ' + us.data.map(y => y.attributes.roles.join('+')).join(' '));
  const i = await api('/v1/apps/' + app.id + '/inAppPurchasesV2?limit=50');
  if (i.errors) console.log('IAP hata', JSON.stringify(i.errors).slice(0, 300));
  for (const x of i.data || []) console.log('ürün', x.attributes.productId, x.attributes.inAppPurchaseType, x.attributes.state);
  console.log('ürün sayısı', (i.data || []).length);
  const yr = await api('/v1/apps/' + app.id + '/customerReviews?limit=50&sort=-createdDate'); console.log('yorum sayısı', (yr.data || []).length);
  for (const x of yr.data || []) console.log('yorum', x.attributes.rating + ' yıldız', x.attributes.territory, x.attributes.createdDate, '|', String(x.attributes.title).slice(0, 80), '|', String(x.attributes.body).replace(/\s+/g, ' ').slice(0, 250));
  // inceleme gönderimleri: durumları ve içindekiler (yalnız durum, kişi bilgisi yok)
  let rs = await api('/v1/reviewSubmissions?filter[app]=' + app.id + '&filter[platform]=IOS&limit=10'); if (!(rs.data || []).length) rs = await api('/v1/apps/' + app.id + '/reviewSubmissions?limit=10');
  console.log('gönderim sayısı', (rs.data || []).length, rs.errors ? '' : JSON.stringify(rs.meta || {}));
  if (rs.errors) console.log('gönderim hata', rs.errors[0].status, rs.errors[0].title);
  for (const x of rs.data || []) { const t = await api('/v1/reviewSubmissions/' + x.id + '/items?limit=50'), say = {}; for (const y of t.data || []) say[y.attributes.state] = (say[y.attributes.state] || 0) + 1; console.log('gönderim', x.attributes.platform, x.attributes.state, x.attributes.submittedDate, JSON.stringify(say)); }
})();
