// App Store: yorumlar, sürümün yayınlanma biçimi, çökme imzaları (salt okunur; kullanıcı adı yazdırmaz)
const crypto = require('crypto'), fs = require('fs');
const KID = process.env.EXPO_ASC_KEY_ID, ISS = process.env.EXPO_ASC_ISSUER_ID, key = fs.readFileSync('/tmp/asc.p8', 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000);
const h = b64({ alg: 'ES256', kid: KID, typ: 'JWT' }), p = b64({ iss: ISS, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
const jwt = h + '.' + p + '.' + crypto.sign('sha256', Buffer.from(h + '.' + p), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
const api = async (y, kabul) => { const r = await fetch('https://api.appstoreconnect.apple.com' + y, { headers: { Authorization: 'Bearer ' + jwt, ...(kabul ? { Accept: kabul } : {}) } }); const m = await r.text(); let j; try { j = JSON.parse(m); } catch (e) { j = { ham: m.slice(0, 300) }; } return { durum: r.status, ...j }; };
const temiz = m => String(m || '').replace(/[\w.-]+@[\w.-]+/g, '@').slice(0, 300);
(async () => {
  const app = (await api('/v1/apps?filter[bundleId]=com.kahveusulu.okey101')).data[0];
  const y = await api('/v1/apps/' + app.id + '/customerReviews?limit=50&sort=-createdDate&include=response');
  console.log('yorumlar HTTP', y.durum, (y.data || []).length); for (const x of y.data || []) console.log('  ', x.attributes.createdDate, x.attributes.rating + ' yıldız', x.attributes.territory, '|', temiz(x.attributes.title), '|', temiz(x.attributes.body), '| cevap:', x.relationships && x.relationships.response && x.relationships.response.data ? 'var' : 'yok');
  const v = await api('/v1/apps/' + app.id + '/appStoreVersions?limit=5&include=build');
  for (const x of v.data || []) { const bd = x.relationships.build.data, b = bd && (v.included || []).find(i => i.id === bd.id); console.log('sürüm', x.attributes.versionString, x.attributes.appStoreState || x.attributes.appVersionState, 'yayın:', x.attributes.releaseType, x.attributes.earliestReleaseDate || '', 'paket', b && b.attributes.version, b && b.attributes.uploadedDate); }
  const rs = await api('/v1/reviewSubmissions?filter[app]=' + app.id + '&limit=5'); for (const x of rs.data || []) console.log('inceleme', x.attributes.state, 'gönderildi', x.attributes.submittedDate);
  const bl = await api('/v1/builds?filter[app]=' + app.id + '&sort=-uploadedDate&limit=20');
  for (const x of bl.data || []) { const d = await api('/v1/builds/' + x.id + '/diagnosticSignatures?limit=20'); if ((d.data || []).length || d.durum !== 200) console.log('paket', x.attributes.version, 'tanı HTTP', d.durum, (d.data || []).map(z => z.attributes.diagnosticType + ' ' + z.attributes.weight + ' ' + temiz(z.attributes.signature)).join(' || ') || temiz(((d.errors || [])[0] || {}).detail)); }
  const pm = await api('/v1/apps/' + app.id + '/perfPowerMetrics', 'application/vnd.apple.xcode-metrics+json'); console.log('ölçüm HTTP', pm.durum, JSON.stringify(pm.insights || pm.errors || pm.productData || pm).slice(0, 500));
  const c = await api('/v1/apps/' + app.id + '/betaFeedbackCrashSubmissions?limit=10'); console.log('deneme çökmesi HTTP', c.durum, (c.data || []).length);
  const f = await api('/v1/apps/' + app.id + '/betaFeedbackScreenshotSubmissions?limit=10'); console.log('deneme geri bildirimi HTTP', f.durum, (f.data || []).length);
})().catch(e => { console.log('HATA', temiz(e.message)); process.exit(1); });
