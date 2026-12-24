// Google Play'de kanalların hangi ülkelere açık olduğunu gösterir (yalnız okur; açtığı taslak düzenlemeyi siler).
const crypto = require('crypto');
const KOK = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.kahveusulu.okey101';
(async () => {
  const s = JSON.parse(process.env.PLAY_SERVIS_JSON), sn = Math.floor(Date.now() / 1000), b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const g = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: s.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: sn, exp: sn + 600 });
  const jr = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: g + '.' + crypto.sign('RSA-SHA256', Buffer.from(g), s.private_key).toString('base64url') }) });
  const T = (await jr.json()).access_token; if (!T) throw new Error('Google girişi olmadı');
  const api = async (m, yol) => { const r = await fetch(KOK + yol, { method: m, headers: { Authorization: 'Bearer ' + T } }), t = await r.text(); if (!r.ok) throw new Error(m + ' HTTP ' + r.status + ' ' + t.replace(/\s+/g, ' ').slice(0, 200)); return t ? JSON.parse(t) : {}; };
  const e = await api('POST', '/edits');
  try {
    for (const k of ['production', 'alpha', 'beta', 'internal']) {
      const c = await api('GET', '/edits/' + e.id + '/countryAvailability/' + k).catch(x => ({ hata: x.message }));
      const l = (c.countries || []).map(x => x.countryCode).sort();
      console.log('ÜLKE', k, '|', c.hata || (l.length + ' ülke' + (l.length ? ': ' + l.slice(0, 200).join(' ') : '')), '| dünyanın kalanı:', !!c.restOfWorld, '| üretimle aynı:', !!c.syncWithProduction);
      const t = await api('GET', '/edits/' + e.id + '/tracks/' + k).catch(() => ({}));
      console.log('SÜRÜM', k, '|', (t.releases || []).map(r => [r.name, r.status, (r.versionCodes || []).join('+')].join(' ')).join(' ; ') || 'boş');
    }
  } finally { await api('DELETE', '/edits/' + e.id).catch(() => {}); }
})().catch(e => { console.log('HATA', e.message); process.exit(1); });
