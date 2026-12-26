// Google Play mağaza sayfasındaki iletişim e-postası. KIP=oku: aynı mı diye bakar (adres yazdırılmaz, kaydetmez). KIP=yaz: yenisini yazar ve kaydeder.
const crypto = require('crypto');
const PAKET = 'com.kahveusulu.okey101', KOK = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' + PAKET;
(async () => {
  const s = JSON.parse(process.env.PLAY_SERVIS_JSON), b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), t = Math.floor(Date.now() / 1000);
  const g = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: s.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 3000 });
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: g + '.' + crypto.sign('RSA-SHA256', Buffer.from(g), s.private_key).toString('base64url') }) });
  const T = (await r.json()).access_token; if (!T) throw new Error('giriş olmadı');
  const api = async (m, y, g2) => { const q = await fetch(KOK + y, { method: m, headers: { Authorization: 'Bearer ' + T, 'Content-Type': 'application/json' }, body: g2 ? JSON.stringify(g2) : m === 'POST' ? '{}' : undefined }); const x = await q.text(); if (!q.ok) { console.log('HATA', m, y.replace(/edits\/\d+/, 'edits/#'), q.status, x.replace(/\S+@\S+/g, '***').slice(0, 400)); return null; } return x ? JSON.parse(x) : {}; };
  const YENI = 'kahveusulu101@gmail.com', e = await api('POST', '/edits'); if (!e) process.exit(1); const E = '/edits/' + e.id; let bitti = false;
  try {
    const d = await api('GET', E + '/details'); console.log('İLETİŞİM E-POSTASI:', d.contactEmail === YENI ? 'YENİ ADRES' : d.contactEmail ? 'BAŞKA ADRES' : 'BOŞ', '| SİTE:', d.contactWebsite || '(boş)');
    if (process.env.KIP === 'yaz' && d.contactEmail !== YENI) { if (await api('PATCH', E + '/details', { contactEmail: YENI }) && await api('POST', E + ':validate') && await api('POST', E + ':commit')) { bitti = true; console.log('YAZILDI'); } }
  } finally { if (!bitti) { await api('DELETE', E); console.log('geçici düzenleme silindi'); } }
})().catch(e => { console.log('HATA', e.message); process.exit(1); });
