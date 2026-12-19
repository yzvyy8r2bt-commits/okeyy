// App Store Connect API: bundle kimliğine "Sign in with Apple" yeteneğini ekler (EAS'ın otomatik eşitlemesi hata veriyor)
const crypto = require('crypto'), fs = require('fs');
const KID = process.env.EXPO_ASC_KEY_ID, ISS = process.env.EXPO_ASC_ISSUER_ID, key = fs.readFileSync('/tmp/asc.p8', 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const h = b64({ alg: 'ES256', kid: KID, typ: 'JWT' }), p = b64({ iss: ISS, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
const sig = crypto.sign('sha256', Buffer.from(h + '.' + p), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
const jwt = h + '.' + p + '.' + sig;
const api = async (yol, opt = {}) => { const r = await fetch('https://api.appstoreconnect.apple.com' + yol, { ...opt, headers: { Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' } }); const t = await r.text(); return [r.status, t ? JSON.parse(t) : {}]; };
(async () => {
  const [s1, b] = await api('/v1/bundleIds?filter[identifier]=com.kahveusulu.okey101&include=bundleIdCapabilities');
  const bid = b.data && b.data.find(x => x.attributes.identifier === 'com.kahveusulu.okey101');
  if (!bid) { console.log('bundle bulunamadı', s1); process.exit(1); }
  const varmi = (b.included || []).some(x => x.attributes && x.attributes.capabilityType === 'APPLE_ID_AUTH');
  console.log('bundle', bid.id, 'apple girişi zaten açık mı:', varmi);
  if (varmi) return;
  const [s2, r] = await api('/v1/bundleIdCapabilities', { method: 'POST', body: JSON.stringify({ data: { type: 'bundleIdCapabilities',
    attributes: { capabilityType: 'APPLE_ID_AUTH', settings: [{ key: 'APPLE_ID_AUTH_APP_CONSENT', options: [{ key: 'PRIMARY_APP_CONSENT' }] }] },
    relationships: { bundleId: { data: { type: 'bundleIds', id: bid.id } } } } }) });
  console.log('ekleme', s2, s2 >= 300 ? JSON.stringify(r.errors && r.errors.map(e => e.detail)) : 'tamam');
  if (s2 >= 300) process.exit(1);
})();
