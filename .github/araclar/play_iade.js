// Google Play'de son 30 günde iade / iptal edilen satın almalar: liste, hizmet hesabının anahtarıyla imzalanıp "satin-al" fonksiyonuna yollanır;
// verilen çip ya da hak orada geri alınır (iade_isle, aynı iade ikinci kez işlenmez). Depo herkese açık: günlüğe yalnız sayılar yazılır.
const crypto = require('crypto');
const PAKET = 'com.kahveusulu.okey101', SUNUCU = 'https://auldmowasprpkdlbnhnj.supabase.co/functions/v1/satin-al';
(async () => {
  const s = JSON.parse(process.env.PLAY_SERVIS_JSON), sn = Math.floor(Date.now() / 1000), b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const imzala = o => { const g = b({ alg: 'RS256', typ: 'JWT', kid: s.private_key_id }) + '.' + b({ iss: s.client_email, iat: sn, exp: sn + 600, ...o }); return g + '.' + crypto.sign('RSA-SHA256', Buffer.from(g), s.private_key).toString('base64url'); };
  const jr = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: imzala({ scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token' }) }) });
  const T = (await jr.json()).access_token; if (!T) throw new Error('Google girişi olmadı');
  const siparis = []; let sayfa = '';
  do {
    const r = await fetch('https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' + PAKET + '/purchases/voidedpurchases?maxResults=1000' + (sayfa ? '&token=' + encodeURIComponent(sayfa) : ''), { headers: { Authorization: 'Bearer ' + T } });
    const j = await r.json(); if (!r.ok) throw new Error('Google HTTP ' + r.status + ' ' + ((j.error && j.error.message) || '').slice(0, 200));
    for (const x of j.voidedPurchases || []) siparis.push(x.orderId || x.purchaseToken);
    sayfa = (j.tokenPagination && j.tokenPagination.nextPageToken) || '';
  } while (sayfa);
  const r = await fetch(SUNUCU, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ googleIade: imzala({ aud: 'okey-iade', siparis: siparis.slice(0, 500) }) }) });
  const c = await r.json().catch(() => ({})); if (!r.ok || !c.ok) throw new Error('sunucu HTTP ' + r.status);
  console.log('Google iadesi:', siparis.length, '· yeni işlenen:', c.islenen);
})().catch(e => { console.log('HATA', e.message); process.exit(1); });
