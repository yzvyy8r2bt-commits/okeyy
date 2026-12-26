// App Store Connect'teki iletişim e-postaları (inceleme ve TestFlight). KIP=oku: yalnız aynı mı diye bakar (adres yazdırılmaz). KIP=yaz: yenisini yazar.
const crypto = require('crypto'), fs = require('fs'), YENI = 'kahveusulu101@gmail.com', yaz = process.env.KIP === 'yaz';
const KID = process.env.EXPO_ASC_KEY_ID, ISS = process.env.EXPO_ASC_ISSUER_ID, key = fs.readFileSync('/tmp/asc.p8', 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000), h = b64({ alg: 'ES256', kid: KID, typ: 'JWT' }), p = b64({ iss: ISS, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
const jwt = h + '.' + p + '.' + crypto.sign('sha256', Buffer.from(h + '.' + p), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
const api = async (y, m = 'GET', g) => { const r = await fetch('https://api.appstoreconnect.apple.com' + y, { method: m, headers: { Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' }, body: g ? JSON.stringify(g) : undefined }); const j = await r.json().catch(() => ({})); return { ok: r.ok, st: r.status, data: j.data, hata: (j.errors || []).map(e => e.title + ': ' + e.detail).join(' | ').replace(/\S+@\S+/g, '***') }; };
const bak = async (ad, tip, x, alan) => {
  if (!x) { console.log(ad, 'yok'); return; } const v = x.attributes[alan]; console.log(ad, alan, v === YENI ? 'YENİ ADRES' : v ? 'BAŞKA ADRES' : 'BOŞ');
  if (yaz && v !== YENI) { const r = await api('/v1/' + tip + '/' + x.id, 'PATCH', { data: { type: tip, id: x.id, attributes: { [alan]: YENI } } }); console.log('  ', r.ok ? 'YAZILDI' : 'OLMADI ' + r.st + ' ' + r.hata.slice(0, 200)); }
};
(async () => {
  const app = (await api('/v1/apps?filter[bundleId]=com.kahveusulu.okey101')).data[0];
  for (const x of (await api('/v1/apps/' + app.id + '/appStoreVersions?limit=5')).data || []) {
    const s = x.attributes.versionString + ' ' + (x.attributes.appStoreState || x.attributes.appVersionState); await bak('inceleme ' + s, 'appStoreReviewDetails', (await api('/v1/appStoreVersions/' + x.id + '/appStoreReviewDetail')).data, 'contactEmail');
    for (const l of (await api('/v1/appStoreVersions/' + x.id + '/appStoreVersionLocalizations')).data || []) console.log('  destek adresi', l.attributes.locale, l.attributes.supportUrl);
  }
  await bak('TestFlight inceleme', 'betaAppReviewDetails', (await api('/v1/apps/' + app.id + '/betaAppReviewDetail')).data, 'contactEmail');
  for (const l of (await api('/v1/apps/' + app.id + '/betaAppLocalizations')).data || []) await bak('TestFlight geri bildirim ' + l.attributes.locale, 'betaAppLocalizations', l, 'feedbackEmail');
})().catch(e => { console.log('HATA', e.message.replace(/\S+@\S+/g, '***')); process.exit(1); });
