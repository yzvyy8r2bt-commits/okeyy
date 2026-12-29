// Google Play mağaza sayfasını mobil/magaza/google-play.json ve mobil/magaza/play/ içindekilerle yeniler (yazı, simge, ekran görüntüleri, site).
// KIP=dene: her şeyi yükler, Google'a doğrulatır, KAYDETMEDEN siler. KIP=kaydet: kaydeder ve Google incelemeye alır;
// bu yüzden yalnız uygulama sahibi onaylayınca çalıştırılır.
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const PAKET = 'com.kahveusulu.okey101', K = 'https://androidpublisher.googleapis.com', U = '/androidpublisher/v3/applications/' + PAKET, D = path.join(__dirname, '../../mobil/magaza');
const S = JSON.parse(fs.readFileSync(path.join(D, 'google-play.json'), 'utf8')), kaydet = /kaydet$/.test(process.env.KIP), yalnizYazi = /^yazi/.test(process.env.KIP), yalnizSimge = /^simge/.test(process.env.KIP);   // yazi-…: resimlere ve siteye dokunmaz · simge-…: yalnız simge
(async () => {
  const s = JSON.parse(process.env.PLAY_SERVIS_JSON), b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), t = Math.floor(Date.now() / 1000);
  const g = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: s.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 3000 });
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: g + '.' + crypto.sign('RSA-SHA256', Buffer.from(g), s.private_key).toString('base64url') }) });
  const T = (await r.json()).access_token; if (!T) throw new Error('giriş olmadı');
  const api = async (m, y, govde, tip) => {
    const q = await fetch(K + (tip ? '/upload' : '') + U + y, { method: m, headers: { Authorization: 'Bearer ' + T, 'Content-Type': tip || 'application/json' }, body: tip ? govde : govde ? JSON.stringify(govde) : undefined });
    const j = await q.json().catch(() => ({})); if (!q.ok) throw new Error(m + ' ' + y.replace(/\/edits\/\d+/, '/edits/…') + ' HTTP ' + q.status + ' ' + ((j.error && j.error.message) || '')); return j;
  };
  const e = (await api('POST', '/edits', {})).id, E = '/edits/' + e, L = E + '/listings/' + S.dil; let bitti = false;
  try {
    if (!yalnizSimge) await api('PUT', L, { language: S.dil, title: S.baslik, shortDescription: S.kisa, fullDescription: S.uzun.join('\n') }); if (!yalnizSimge) console.log('yazı tamam');
    if (!yalnizYazi) {
    const yukle = async (tur, dosyalar) => { await api('DELETE', L + '/' + tur); for (const f of dosyalar) await api('POST', L + '/' + tur + '?uploadType=media', fs.readFileSync(path.join(D, 'play', f)), /png$/.test(f) ? 'image/png' : 'image/jpeg'); console.log(tur, dosyalar.length, 'resim'); };
    await yukle('icon', ['ikon_512.png']);
    if (!yalnizSimge) {
    await yukle('featureGraphic', ['ust_gorsel.jpg']); await yukle('phoneScreenshots', fs.readdirSync(path.join(D, 'play')).filter(f => /^\d_.*\.jpg$/.test(f)).sort());
    await api('PATCH', E + '/details', { contactWebsite: S.site }); console.log('site', S.site);
    }
    }
    await api('POST', E + ':validate'); console.log('Google doğruladı');
    if (kaydet) { await api('POST', E + ':commit'); bitti = true; console.log('KAYDEDİLDİ, Google incelemesine gitti'); }
  } finally { if (!bitti) { await api('DELETE', E).catch(() => {}); console.log('kaydedilmedi, geçici düzenleme silindi'); } }
})().catch(e => { console.log('HATA', e.message); process.exit(1); });
