// Google Play: yorumlar, yayındaki paketler, çökme ve donma oranları (salt okunur; kullanıcı adı yazdırmaz)
const crypto = require('crypto');
const PAKET = 'com.kahveusulu.okey101';
const s = JSON.parse(process.env.PLAY_SERVIS_JSON), b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), t = Math.floor(Date.now() / 1000);
async function jeton(scope) {
  const g = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: s.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 3000 });
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: g + '.' + crypto.sign('RSA-SHA256', Buffer.from(g), s.private_key).toString('base64url') }) });
  return (await r.json()).access_token;
}
const temiz = m => String(m || '').replace(/projects?[ /]+\d+/g, 'proje').replace(/\d{9,}/g, '#').replace(/[\w.-]+@[\w.-]+/g, '@').slice(0, 260);
(async () => {
  const T = await jeton('https://www.googleapis.com/auth/androidpublisher');
  const al = async (y, o = {}) => { const q = await fetch('https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' + PAKET + y, { headers: { Authorization: 'Bearer ' + T }, ...o }); return [q.status, await q.json().catch(() => ({}))]; };
  const [d, y] = await al('/reviews?maxResults=100');
  console.log('yorumlar HTTP', d, (y.reviews || []).length, temiz(y.error && y.error.message));
  for (const r of y.reviews || []) for (const c of r.comments || []) if (c.userComment) { const u = c.userComment; console.log(' ', new Date(+u.lastModified.seconds * 1000).toISOString().slice(0, 16), u.starRating + ' yıldız', 'sürüm', u.appVersionCode || '-', 'Android', u.androidOsVersion || '-', u.device || '-', '|', temiz(u.text)); }
  const R = await jeton('https://www.googleapis.com/auth/playdeveloperreporting');
  const rapor = async (yol, govde) => { const q = await fetch('https://playdeveloperreporting.googleapis.com/v1beta1/' + yol, { method: govde ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + R, 'Content-Type': 'application/json' }, body: govde ? JSON.stringify(govde) : undefined }); return [q.status, await q.json().catch(() => ({}))]; };
  for (const [ad, m] of [['crashRate', ['crashRate', 'userPerceivedCrashRate', 'distinctUsers']], ['anrRate', ['anrRate', 'userPerceivedAnrRate', 'distinctUsers']], ['slowStartRate', ['slowStartRate', 'distinctUsers']]]) {
    const [k, bilgi] = await rapor('apps/' + PAKET + '/' + ad + 'MetricSet'); if (k !== 200) { console.log(ad, 'HTTP', k, temiz(bilgi.error && bilgi.error.message)); continue; }
    const f = (bilgi.freshnessInfo || {}).freshnesses || [], son = (f.find(x => x.aggregationPeriod === 'DAILY') || {}).latestEndTime; if (!son) { console.log(ad, 'veri yok'); continue; }
    const bas = new Date(Date.UTC(son.year, son.month - 1, son.day) - 10 * 864e5), g = x => ({ year: x.getUTCFullYear(), month: x.getUTCMonth() + 1, day: x.getUTCDate(), timeZone: son.timeZone });
    const [k2, v] = await rapor('apps/' + PAKET + '/' + ad + 'MetricSet:query', { timelineSpec: { aggregationPeriod: 'DAILY', startTime: g(bas), endTime: son }, dimensions: ad === 'slowStartRate' ? ['startType'] : ['versionCode'], metrics: m, pageSize: 200 });
    console.log(ad, 'HTTP', k2, 'satır', (v.rows || []).length, temiz(v.error && v.error.message));
    for (const r of v.rows || []) console.log('  ', r.startTime.month + '/' + r.startTime.day, (r.dimensions || []).map(x => x.stringValue || x.int64Value).join(' '), (r.metrics || []).map(x => x.metric + '=' + ((x.decimalValue || {}).value || '0')).join(' '));
  }
  const [k3, h] = await rapor('apps/' + PAKET + '/errorIssues:search?pageSize=50'); console.log('hatalar HTTP', k3, (h.errorIssues || []).length, temiz(h.error && h.error.message));
  for (const x of h.errorIssues || []) console.log('  ', x.type, x.errorReportCount + ' kez', x.distinctUsers + ' kişi', temiz(x.cause), '|', temiz(x.location), 'son', x.lastErrorReportTime, 'sürüm', (x.lastAppVersion || {}).versionCode, 'Android', (x.lastOsVersion || {}).apiLevel);
})().catch(e => { console.log('HATA', temiz(e.message)); process.exit(1); });
