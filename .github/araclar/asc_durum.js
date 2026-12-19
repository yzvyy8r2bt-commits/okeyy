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
  for (const x of b.data) console.log('paket', x.attributes.version, x.attributes.processingState, x.attributes.uploadedDate);
})();
