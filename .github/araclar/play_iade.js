// Google Play'de son 30 günde iade / iptal edilen satın almalar: verilen çip ya da hak geri alınır (veritabanındaki iade_isle).
// Aynı iade ikinci kez işlenmez. Depo herkese açık olduğu için günlüğe sipariş numarası yazılmaz, yalnız sayılar.
const crypto = require('crypto');
const PAKET = 'com.kahveusulu.okey101', PROJE = 'auldmowasprpkdlbnhnj';
async function sql(q) {
  const r = await fetch('https://api.supabase.com/v1/projects/' + PROJE + '/database/query', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.SUPABASE_ACCESS_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ query: q }) });
  const t = await r.text(); if (!r.ok) throw new Error('veritabanı HTTP ' + r.status + ' ' + t.slice(0, 160)); return JSON.parse(t || '[]');
}
(async () => {
  const s = JSON.parse(process.env.PLAY_SERVIS_JSON), b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), sn = Math.floor(Date.now() / 1000);
  const g = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: s.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: sn, exp: sn + 3000 });
  const jr = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: g + '.' + crypto.sign('RSA-SHA256', Buffer.from(g), s.private_key).toString('base64url') }) });
  const T = (await jr.json()).access_token; if (!T) throw new Error('Google girişi olmadı');
  const [hazir] = await sql("select to_regprocedure('public.iade_isle(text)') is not null as var"); if (!hazir.var) { console.log('iade işlemi veritabanında henüz yok, atlandı'); return; }
  let n = 0, islenen = 0, sayfa = '';
  do {
    const r = await fetch('https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' + PAKET + '/purchases/voidedpurchases?maxResults=1000' + (sayfa ? '&token=' + encodeURIComponent(sayfa) : ''), { headers: { Authorization: 'Bearer ' + T } });
    const j = await r.json(); if (!r.ok) throw new Error('Google HTTP ' + r.status + ' ' + ((j.error && j.error.message) || '').slice(0, 200));
    for (const x of j.voidedPurchases || []) {
      n++; const id = x.orderId || x.purchaseToken; if (!/^[\w.:-]{5,400}$/.test(id || '')) continue;
      const [c] = await sql("select public.iade_isle('and:" + id + "') as c"); const o = typeof c.c === 'string' ? JSON.parse(c.c) : c.c; if (o && o.islendi) islenen++;
    }
    sayfa = (j.tokenPagination && j.tokenPagination.nextPageToken) || '';
  } while (sayfa);
  console.log('Google iadesi:', n, '· yeni işlenen:', islenen);
})().catch(e => { console.log('HATA', e.message); process.exit(1); });
