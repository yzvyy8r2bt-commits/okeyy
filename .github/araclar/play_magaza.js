// Google Play mağaza yazısını, iletişim bilgisini ve kanallardaki sürümleri YALNIZCA okur.
// Okumak için geçici bir "edit" açar ve kaydetmeden siler; Play Console'da hiçbir şey değişmez.
const crypto = require('crypto');
const PAKET = 'com.kahveusulu.okey101', KOK = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' + PAKET;
(async () => {
  const s = JSON.parse(process.env.PLAY_SERVIS_JSON), b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), t = Math.floor(Date.now() / 1000);
  const g = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: s.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 3000 });
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: g + '.' + crypto.sign('RSA-SHA256', Buffer.from(g), s.private_key).toString('base64url') }) });
  const T = (await r.json()).access_token; if (!T) throw new Error('giriş olmadı');
  const api = async (m, y) => { const q = await fetch(KOK + y, { method: m, headers: { Authorization: 'Bearer ' + T, 'Content-Type': 'application/json' }, body: m === 'POST' ? '{}' : undefined }); const x = await q.text(); if (!q.ok) { console.log('HATA', m, y.replace(/edits\/\d+/, 'edits/#'), q.status, x.slice(0, 300)); return null; } return x ? JSON.parse(x) : {}; };
  const e = await api('POST', '/edits'); if (!e) process.exit(1);
  try {
    const l = await api('GET', '/edits/' + e.id + '/listings'); ((l && l.listings) || []).forEach(x => console.log('== DİL', x.language, '\nBAŞLIK:', x.title, '\nKISA:', x.shortDescription, '\nUZUN:\n' + x.fullDescription));
    for (const x of (l && l.listings) || []) for (const tur of ['icon', 'featureGraphic', 'phoneScreenshots']) { const im = await api('GET', '/edits/' + e.id + '/listings/' + x.language + '/' + tur); console.log('RESİM', x.language, tur, ((im && im.images) || []).length, ((im && im.images) || []).map(k => k.url).join(' ')); }
    const d = await api('GET', '/edits/' + e.id + '/details'); if (d) console.log('SİTE:', d.contactWebsite || '(boş)', '| VARSAYILAN DİL:', d.defaultLanguage, '| E-POSTA VAR MI:', !!d.contactEmail);
    const k = await api('GET', '/edits/' + e.id + '/tracks'); ((k && k.tracks) || []).forEach(x => console.log('KANAL', x.track, JSON.stringify((x.releases || []).map(z => ({ ad: z.name, kod: z.versionCodes, durum: z.status })))));
  } finally { await api('DELETE', '/edits/' + e.id); console.log('geçici edit silindi, değişiklik yok'); }
})().catch(e => { console.log('HATA', e.message); process.exit(1); });
