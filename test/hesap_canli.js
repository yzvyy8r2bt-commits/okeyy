// Canlı: misafir → e-posta bağla → başka "telefondan" e-postayla gir → aynı hesap mı
const URL = 'https://auldmowasprpkdlbnhnj.supabase.co', KEY = 'sb_publishable_Rfg2quKE6-4_Zz8qF-_bvw_SMQFsxQv';
const post = async (p, b, tok) => { const r = await fetch(URL + p, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(b) }); return [r.status, await r.json().catch(() => ({}))]; };
(async () => {
  const [, s] = await post('/auth/v1/signup', {});
  const email = 'deneme' + Date.now() + '@ornek-test.com';
  const [st, j] = await post('/functions/v1/oyun', { a: 'eposta_bagla', email, sifre: 'gizli123' }, s.access_token);
  console.log('bagla', st, j.ok, j.msg || '');
  const [st2, g] = await post('/auth/v1/token?grant_type=password', { email, password: 'gizli123' });
  console.log('giris', st2, g.user && g.user.id === s.user.id ? 'AYNI HESAP' : 'FARKLI', g.error_code || '');
  const [, d] = await post('/rest/v1/rpc/hesap_durumu', {}, g.access_token);
  console.log('durum', JSON.stringify(d));
  const [st3, a] = await post('/functions/v1/oyun', { a: 'apple_bagla', token: 'x.y.z' }, g.access_token);
  console.log('apple sahte', st3, a.ok, a.msg);
  const [st4, sil] = await post('/functions/v1/oyun', { a: 'hesap_sil', onay: 'SİL' }, g.access_token);
  console.log('sil', st4, sil.ok, sil.msg);
  const [st5] = await post('/auth/v1/token?grant_type=password', { email, password: 'gizli123' });
  console.log('silindikten sonra giriş', st5);
  if (!sil.ok || st5 === 200) process.exit(1);
  if (!(j.ok && g.user && g.user.id === s.user.id && d && d.eposta === email && !a.ok)) process.exit(1);
})();
