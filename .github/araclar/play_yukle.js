// Google Play'e paket yükler. KANAL: alpha (kapalı test) ya da production (herkes). DURUM: draft (taslak, kimseye gitmez) ya da completed.
// PAKET_DOSYA verilirse o dosyayı yükler; verilmezse KOD ile daha önce yüklenmiş paketi kanala koyar.
const crypto = require('crypto'), fs = require('fs');
const AD = 'com.kahveusulu.okey101', UC = 'https://androidpublisher.googleapis.com', KOK = UC + '/androidpublisher/v3/applications/' + AD;
const { KANAL, DURUM, KOD, PAKET_DOSYA, NOTLAR, SURUM } = process.env;
(async () => {
  if (!['alpha', 'production'].includes(KANAL) || !['draft', 'completed'].includes(DURUM)) throw new Error('kanal ya da durum yanlış');
  const s = JSON.parse(process.env.PLAY_SERVIS_JSON), b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), t = Math.floor(Date.now() / 1000);
  const g = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: s.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 900 });
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: g + '.' + crypto.sign('RSA-SHA256', Buffer.from(g), s.private_key).toString('base64url') }) });
  const T = (await r.json()).access_token; if (!T) throw new Error('giriş olmadı');
  const api = async (m, u, govde, tur) => { const q = await fetch(u, { method: m, headers: { Authorization: 'Bearer ' + T, 'Content-Type': tur || 'application/json' }, body: govde }); const y = await q.text(); if (!q.ok) throw new Error(m + ' ' + u.split('/').pop().split('?')[0] + ' ' + q.status + ' ' + y.slice(0, 700)); return y ? JSON.parse(y) : {}; };
  const e = await api('POST', KOK + '/edits', '{}');
  try {
    let kod = KOD;
    if (PAKET_DOSYA) { const d = fs.readFileSync(PAKET_DOSYA); console.log('paket', Math.round(d.length / 1048576) + ' MB'); const y = await api('POST', UC + '/upload/androidpublisher/v3/applications/' + AD + '/edits/' + e.id + '/bundles?uploadType=media', d, 'application/octet-stream'); kod = String(y.versionCode); console.log('yüklendi, kod', kod); }
    if (!kod) throw new Error('paket kodu yok');
    const surum = { name: (SURUM || '1.0.1') + ' (' + kod + ')', versionCodes: [kod], status: DURUM }; if (NOTLAR) surum.releaseNotes = [{ language: 'tr-TR', text: NOTLAR.slice(0, 500) }];
    await api('PUT', KOK + '/edits/' + e.id + '/tracks/' + KANAL, JSON.stringify({ track: KANAL, releases: [surum] }));
    await api('POST', KOK + '/edits/' + e.id + ':commit'); console.log('TAMAM', KANAL, DURUM, kod);
  } catch (h) { console.log('HATA', h.message); await fetch(KOK + '/edits/' + e.id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + T } }).catch(() => 0); process.exit(1); }
})().catch(h => { console.log('HATA', h.message); process.exit(1); });
