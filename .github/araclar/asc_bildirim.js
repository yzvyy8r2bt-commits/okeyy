// App Store Connect: iade bildirimlerinin (App Store Server Notifications V2) geleceği adresi yazar, sonra okuyup gösterir.
const crypto = require('crypto'), fs = require('fs');
const ADRES = 'https://auldmowasprpkdlbnhnj.supabase.co/functions/v1/satin-al';
const KID = process.env.EXPO_ASC_KEY_ID, ISS = process.env.EXPO_ASC_ISSUER_ID, key = fs.readFileSync('/tmp/asc.p8', 'utf8');
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000);
const h = b64({ alg: 'ES256', kid: KID, typ: 'JWT' }), p = b64({ iss: ISS, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
const jwt = h + '.' + p + '.' + crypto.sign('sha256', Buffer.from(h + '.' + p), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
const api = async (m, y, g) => { const r = await fetch('https://api.appstoreconnect.apple.com' + y, { method: m, headers: { Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' }, body: g ? JSON.stringify(g) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + JSON.stringify(j.errors || j).slice(0, 400)); return j; };
const goster = a => console.log('gerçek:', a.subscriptionStatusUrl, a.subscriptionStatusUrlVersion, '| deneme:', a.subscriptionStatusUrlForSandbox, a.subscriptionStatusUrlVersionForSandbox);
(async () => {
  const app = (await api('GET', '/v1/apps?filter[bundleId]=com.kahveusulu.okey101')).data[0];
  goster(app.attributes);
  const r = await api('PATCH', '/v1/apps/' + app.id, { data: { type: 'apps', id: app.id, attributes: { subscriptionStatusUrl: ADRES, subscriptionStatusUrlVersion: 'V2', subscriptionStatusUrlForSandbox: ADRES, subscriptionStatusUrlVersionForSandbox: 'V2' } } });
  goster(r.data.attributes);
})().catch(e => { console.log('HATA', e.message); process.exit(1); });
