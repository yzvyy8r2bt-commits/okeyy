// "Herkese açma" provası: paketi üretim kanalına koyan bir taslak düzenleme hazırlar, Google'a doğrulatır ve SİLER. Hiçbir şey gönderilmez.
const crypto = require('crypto');
const KOK = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.kahveusulu.okey101', KOD = process.env.KOD || '5';
(async () => {
  const s = JSON.parse(process.env.PLAY_SERVIS_JSON), sn = Math.floor(Date.now() / 1000), b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const g = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: s.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: sn, exp: sn + 600 });
  const jr = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: g + '.' + crypto.sign('RSA-SHA256', Buffer.from(g), s.private_key).toString('base64url') }) });
  const T = (await jr.json()).access_token; if (!T) throw new Error('Google girişi olmadı');
  const api = async (m, yol, govde) => { const r = await fetch(KOK + yol, { method: m, headers: { Authorization: 'Bearer ' + T, 'Content-Type': 'application/json' }, body: govde ? JSON.stringify(govde) : undefined }), t = await r.text(); if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + t.replace(/\s+/g, ' ').slice(0, 900)); return t ? JSON.parse(t) : {}; };
  const e = await api('POST', '/edits');
  try {
    for (const durum of ['draft', 'completed']) {
      try {
        await api('PUT', '/edits/' + e.id + '/tracks/production', { track: 'production', releases: [{ name: '1.0.1 (' + KOD + ')', versionCodes: [KOD], status: durum }] });
        await api('POST', '/edits/' + e.id + ':validate'); console.log('PROVA', durum, '| Google itiraz etmedi');
      } catch (h) { console.log('PROVA', durum, '| İTİRAZ', h.message); }
    }
  } finally { await api('DELETE', '/edits/' + e.id).then(() => console.log('prova silindi, hiçbir şey gönderilmedi')).catch(h => console.log('silinemedi', h.message)); }
})().catch(e => { console.log('HATA', e.message); process.exit(1); });
