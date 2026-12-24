// Google Play'de tek bir siparişe bakar (yalnız okur): test alışverişi mi gerçek ödeme mi, uygulama satın almayı tamamlamış mı.
// Sipariş numarası olay dosyasından okunur ve maskelenir. Depo herkese açık: günlüğe numara, alıcı ya da jeton yazılmaz.
const crypto = require('crypto'), fs = require('fs');
const PAKET = 'com.kahveusulu.okey101', KOK = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' + PAKET;
(async () => {
  const no = String((JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')).inputs || {}).siparis || '').trim();
  if (!/^GPA\.[\d-]+(\.\.\d+)?$/.test(no)) throw new Error('sipariş numarası yok');
  console.log('::add-mask::' + no);
  const s = JSON.parse(process.env.PLAY_SERVIS_JSON), sn = Math.floor(Date.now() / 1000), b = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const g = b({ alg: 'RS256', typ: 'JWT' }) + '.' + b({ iss: s.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: sn, exp: sn + 600 });
  const jr = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: g + '.' + crypto.sign('RSA-SHA256', Buffer.from(g), s.private_key).toString('base64url') }) });
  const T = (await jr.json()).access_token; if (!T) throw new Error('Google girişi olmadı');
  const al = async (yol) => { const r = await fetch(KOK + yol, { headers: { Authorization: 'Bearer ' + T } }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(yol.split('/')[1] + ' HTTP ' + r.status + ' ' + String((j.error && j.error.message) || '').replace(no, '***').slice(0, 200)); return j; };
  const para = m => m ? (Number(m.units || 0) + (m.nanos || 0) / 1e9).toFixed(2) + ' ' + m.currencyCode : 'yok';
  const o = await al('/orders/' + encodeURIComponent(no)), jeton = o.purchaseToken; if (jeton) console.log('::add-mask::' + jeton);
  const urun = ((o.lineItems || [])[0] || {}).productId;
  console.log('sipariş durumu:', o.state, '· ürün:', urun, '· tutar:', para(o.total), '· vergi:', para(o.tax));
  const p = await al('/purchases/products/' + encodeURIComponent(urun) + '/tokens/' + encodeURIComponent(jeton));
  console.log('tür:', p.purchaseType === 0 ? 'TEST ALIŞVERİŞİ (para çekilmez)' : p.purchaseType === undefined ? 'GERÇEK ÖDEME' : 'başka (' + p.purchaseType + ')');
  console.log('ödeme:', ['tamam', 'iptal', 'bekliyor'][p.purchaseState], '· uygulama tamamladı mı:', p.consumptionState === 1 ? 'evet, yeniden alınabilir' : 'HAYIR', '· onay:', p.acknowledgementState === 1 ? 'var' : 'YOK', '· ülke:', p.regionCode);
  const v2 = await al('/purchases/productsv2/tokens/' + encodeURIComponent(jeton)).catch(e => ({ hata: e.message }));
  console.log('ikinci kaynak:', v2.hata || (v2.testPurchaseContext ? 'test ' + JSON.stringify(v2.testPurchaseContext) : 'test işareti yok'));
})().catch(e => { console.log('HATA', e.message); process.exit(1); });
